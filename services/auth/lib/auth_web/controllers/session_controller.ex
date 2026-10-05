defmodule AuthWeb.SessionController do
  use AuthWeb, :controller

  action_fallback AuthWeb.FallbackController

  def register(conn, params) do
    with {:ok, user} <- Auth.Accounts.register(params) do
      Auth.Events.publish_registered(user)
      conn |> put_status(201) |> session(user)
    end
  end

  def login(conn, %{"email" => email, "password" => password}) do
    key = login_key(conn, email)

    if Auth.RateLimit.allow?(key, 10, 60_000) do
      with {:ok, user} <- Auth.Accounts.authenticate(email, password) do
        session(conn, user)
      end
    else
      {:error, :rate_limited}
    end
  end

  def login(_conn, _), do: {:error, :invalid_credentials}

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
