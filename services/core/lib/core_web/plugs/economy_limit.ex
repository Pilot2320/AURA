defmodule CoreWeb.Plugs.EconomyLimit do
  import Plug.Conn
  def init(opts), do: opts

  def call(conn, _) do
    protected =
      String.starts_with?(conn.request_path, ["/shop", "/economy"]) or
        String.ends_with?(conn.request_path, "/steam")

    kind = if conn.method in ["GET", "HEAD"], do: :read, else: :write

    if protected and not Core.EconomyRateLimit.allow?(conn.assigns.current_user_id, kind) do
      conn
      |> put_resp_header("retry-after", "60")
      |> AuraCommon.Error.fallback({:error, :rate_limited})
      |> halt()
    else
      conn
    end
  end
end
