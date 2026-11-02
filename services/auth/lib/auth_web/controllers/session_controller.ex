defmodule AuthWeb.SessionController do
  use AuthWeb, :controller

  action_fallback AuthWeb.FallbackController

  def register(conn, params) do
    with {:ok, challenge, code} <- Auth.Codes.start_register(params),
         :ok <- Auth.Mail.code(challenge.email, :register, code, challenge.nickname) do
      challenge(conn, challenge, 202)
    end
  end

  def login(conn, %{"email" => email, "password" => password})
      when is_binary(email) and byte_size(email) <= 254 and is_binary(password) and
             byte_size(password) <= 1024 do
    key = "login:" <> String.downcase(String.slice(to_string(email), 0, 254))

    if Auth.RateLimit.allow?(key, 10, 60_000) do
      case Auth.Accounts.authenticate(email, password) do
        {:ok, user} ->
          cond do
            Auth.Accounts.banned?(user) -> banned(conn, user)
            user.login_two_factor -> send_login_code(conn, user)
            true -> session(conn, user)
          end

        {:error, reason} ->
          {:error, reason}
      end
    else
      {:error, :rate_limited}
    end
  end

  def login(_conn, _), do: {:error, :invalid_credentials}

  def verify_email(conn, %{"challenge_id" => id, "code" => code}) do
    case Auth.Codes.verify(id, code) do
      {:ok, user, :registered} ->
        Auth.Events.publish_registered(user)
        session(conn, user)

      {:ok, user, :login} ->
        session(conn, user)

      {:ok, user, :email_changed} ->
        Auth.Events.publish_updated(user)
        session(conn, user)

      {:error, reason} ->
        {:error, reason}
    end
  end

  def verify_email(_conn, _), do: {:error, :invalid_code}

  def resend_email(conn, %{"challenge_id" => id}) do
    with {:ok, challenge, code} <- Auth.Codes.resend(id),
         :ok <-
           Auth.Mail.code(challenge.email, purpose(challenge.purpose), code, nickname(challenge)) do
      challenge(conn, challenge, 200)
    end
  end

  def resend_email(_conn, _), do: {:error, :not_found}

  def refresh(conn, _) do
    with {:ok, {user, raw}} <- Auth.Accounts.rotate_refresh(conn.req_cookies["aura_refresh"]),
         {:ok, access} <- Auth.Token.issue(user, Auth.Sessions.id_for(raw)) do
      conn
      |> put_refresh(raw)
      |> json(%{accessToken: access})
    else
      _ -> AuraCommon.Error.send(conn, 401, "unauthorized", "Нужно войти заново")
    end
  end

  def logout(conn, _) do
    Auth.Accounts.revoke_refresh(conn.req_cookies["aura_refresh"])

    conn
    |> delete_resp_cookie("aura_refresh", path: "/api/auth")
    |> send_resp(204, "")
  end

  def jwks(conn, _), do: json(conn, Auth.Keys.jwks())

  defp send_login_code(conn, user) do
    with {:ok, challenge, code} <- Auth.Codes.start_login(user),
         :ok <- Auth.Mail.code(user.email, :login, code, user.nickname) do
      challenge(conn, challenge, 200)
    end
  end

  defp challenge(conn, challenge, status) do
    conn
    |> put_status(status)
    |> json(%{challengeId: challenge.id, purpose: challenge.purpose})
  end

  # Ник для приветствия в письме: у регистрации он в заявке, у входа — у пользователя
  defp nickname(%{nickname: nickname}) when is_binary(nickname), do: nickname

  defp nickname(%{user_id: id}) when is_binary(id) do
    case Auth.Repo.get(Auth.Accounts.User, id) do
      %{nickname: nickname} -> nickname
      nil -> nil
    end
  end

  defp nickname(_), do: nil

  defp purpose("register"), do: :register
  defp purpose("login"), do: :login
  defp purpose("email_change"), do: :email_change

  # Бан проверяется на любом пути к сессии: пароль, код с почты, смена почты (#41). Login проверяет его раньше кода —
  # забаненному код на почту не уходит; и только после верного пароля, чтобы ответ не выдавал, есть ли аккаунт
  defp session(conn, user) do
    if Auth.Accounts.banned?(user), do: banned(conn, user), else: open_session(conn, user)
  end

  defp banned(conn, user) do
    term =
      case user.banned_until do
        nil -> "навсегда"
        at -> "до #{Calendar.strftime(at, "%d.%m.%Y %H:%M")} UTC"
      end

    reason = if user.ban_reason, do: ". Причина: #{user.ban_reason}", else: ""
    AuraCommon.Error.send(conn, 403, "banned", "Аккаунт заблокирован #{term}#{reason}")
  end

  defp open_session(conn, user) do
    with {:ok, %{raw: raw, access: access, user: current}} <- Auth.Accounts.open_session(user) do
      Auth.Events.publish_login(current)

      conn
      |> put_refresh(raw)
      |> json(%{
        accessToken: access,
        user: AuraCommon.Identity.user(current.id, current.nickname, %{presence: "online"})
      })
    end
  end

  defp put_refresh(conn, raw) do
    put_resp_cookie(conn, "aura_refresh", raw,
      http_only: true,
      same_site: "Lax",
      path: "/api/auth",
      max_age: 30 * 24 * 3600,
      secure: Application.get_env(:auth, :secure_cookies, false)
    )
  end
end
