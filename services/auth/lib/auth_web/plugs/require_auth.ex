defmodule AuthWeb.Plugs.RequireAuth do
  import Plug.Conn

  def init(opts), do: opts

  def call(conn, _opts) do
    with ["Bearer " <> token] <- get_req_header(conn, "authorization"),
         {:ok, %{"sub" => user_id}} <- Auth.Token.verify_access(token) do
      assign(conn, :user_id, user_id)
    else
      _ ->
        conn
        |> AuraCommon.Error.send(401, "unauthorized", "Нужно войти")
        |> halt()
    end
  end
end
