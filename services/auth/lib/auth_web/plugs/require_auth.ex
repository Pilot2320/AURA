defmodule AuthWeb.Plugs.RequireAuth do
  import Plug.Conn

  def init(opts), do: opts

  def call(conn, _opts) do
    with ["Bearer " <> token] <- get_req_header(conn, "authorization"),
         {:ok, %{"sub" => user_id, "sid" => sid}} <- Auth.Token.verify_access(token),
         true <- Auth.Sessions.active?(user_id, sid) do
      conn |> assign(:user_id, user_id) |> assign(:session_id, sid)
    else
      _ ->
        conn
        |> AuraCommon.Error.send(401, "unauthorized", "Нужно войти")
        |> halt()
    end
  end
end
