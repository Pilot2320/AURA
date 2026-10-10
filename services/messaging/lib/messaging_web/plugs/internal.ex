defmodule MessagingWeb.Plugs.Internal do
  import Plug.Conn

  def init(opts), do: opts

  def call(conn, _opts) do
    expected = Application.fetch_env!(:messaging, :internal_token)

    case get_req_header(conn, "x-internal-token") do
      [^expected] ->
        conn

      _ ->
        conn
        |> put_status(401)
        |> Phoenix.Controller.json(%{error: %{code: "unauthorized", message: "Нет доступа"}})
        |> halt()
    end
  end
end
