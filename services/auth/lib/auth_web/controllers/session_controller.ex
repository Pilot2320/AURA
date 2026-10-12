defmodule AuthWeb.SessionController do
  use AuthWeb, :controller

  action_fallback AuthWeb.FallbackController

  def register(conn, params) do
    with {:ok, challenge, code} <- Auth.Codes.start_register(params),
         :ok <- Auth.Mail.code(challenge.email, :register, code, challenge.nickname) do
      challenge(conn, challenge, 202)
    end
  end

  def login(conn, %{"email" => email, "password" => password}) do
    key = login_key(conn, email)

    if Auth.RateLimit.allow?(key, 10, 60_000) do
      case Auth.Accounts.authenticate(email, password) do
        {:ok, %{login_two_factor: true} = user} -> send_login_code(conn, user)
        {:ok, user} -> session(conn, user)
        {:error, reason} -> {:error, reason}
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
         {:ok, access} <- Auth.Token.issue(user) do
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

  defp session(conn, user) do
    {:ok, access} = Auth.Token.issue(user)
    raw = Auth.Accounts.issue_refresh(user)

    conn
    |> put_refresh(raw)
    |> json(%{
      accessToken: access,
      user: AuraCommon.Identity.user(user.id, user.nickname, %{presence: "online"})
    })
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

  defp login_key(conn, email) do
    ip = conn.remote_ip |> :inet.ntoa() |> to_string()
    ip <> ":" <> String.downcase(to_string(email))
  end
end
