defmodule MessagingWeb.Plugs.Internal do
  import Plug.Conn

  def init(opts), do: opts

  def call(conn, _opts) do
    expected =
      Application.fetch_env!(:messaging, :internal_token) |> String.trim() |> String.trim("\"")

    token =
      case get_req_header(conn, "x-internal-token") do
        [val | _] -> val |> String.trim() |> String.trim("\"")
        _ -> nil
      end

    if token != nil and token == expected do
      conn
    else
      conn
      |> put_status(401)
      |> Phoenix.Controller.json(%{error: %{code: "unauthorized", message: "Нет доступа"}})
      |> halt()
    end
  end
end
