defmodule MessagingWeb.Plugs.RequireAuth do
  import Plug.Conn

  def init(opts), do: opts

  def call(conn, _opts) do
    with ["Bearer " <> token] <- get_req_header(conn, "authorization"),
         {:ok, %{user_id: user_id} = claims} <- Messaging.Auth.verify(token) do
      Logger.metadata(user_id: user_id)
      conn |> assign(:current_user_id, user_id) |> assign(:claims, claims)
    else
      _ ->
        conn
        |> put_status(401)
        |> Phoenix.Controller.json(%{
          error: %{code: "unauthorized", message: "Нужно войти заново"}
        })
        |> halt()
    end
  end
end
