defmodule AuthWeb.Plugs.AuthLimit do
  import Plug.Conn

  @paths ~w(/auth/register /auth/login /auth/email/verify /auth/email/resend /auth/password /auth/email/change)
  @reset_paths ~w(/auth/password/reset/request /auth/password/reset/confirm)
  def init(opts), do: opts

  def call(conn, _) do
    if conn.method == "POST" and limited?(conn) do
      conn
      |> put_resp_header("retry-after", "60")
      |> AuraCommon.Error.fallback({:error, :rate_limited})
      |> halt()
    else
      conn
    end
  end

  defp limited?(%{request_path: path} = conn) when path in @reset_paths do
    limit = if path == "/auth/password/reset/request", do: 15, else: 40
    not Auth.RateLimit.allow?({:reset_ip, path, client_ip(conn)}, limit, 60_000)
  end

  defp limited?(conn) do
    conn.request_path in @paths and not Auth.RateLimit.allow?({:ip, client_ip(conn)}, 120, 60_000)
  end

  # The gateway overwrites both headers. Direct clients cannot select another
  # bucket with X-Forwarded-For or an unauthenticated proxy header.
  defp client_ip(conn) do
    secret = Application.get_env(:auth, :internal_token, "")

    with true <- is_binary(secret) and byte_size(secret) >= 16,
         [token] <- get_req_header(conn, "x-aura-proxy-token"),
         true <- Plug.Crypto.secure_compare(token, secret),
         [ip] when byte_size(ip) <= 45 <- get_req_header(conn, "x-aura-client-ip"),
         {:ok, address} <- :inet.parse_address(String.to_charlist(ip)) do
      address
    else
      _ -> conn.remote_ip
    end
  end
end
