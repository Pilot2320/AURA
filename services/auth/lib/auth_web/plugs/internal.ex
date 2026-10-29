defmodule AuthWeb.Plugs.Internal do
  import Plug.Conn

  def init(opts), do: opts

  def call(conn, _opts) do
    expected = Application.fetch_env!(:auth, :internal_token)

    # secure_compare — время сравнения не зависит от того, сколько символов совпало (токен не подобрать по задержке)
    case get_req_header(conn, "x-internal-token") do
      [token] when is_binary(token) ->
        if Plug.Crypto.secure_compare(token, expected), do: conn, else: deny(conn)

      _ ->
        deny(conn)
    end
  end

  defp deny(conn) do
    conn
    |> put_status(401)
    |> Phoenix.Controller.json(%{error: %{code: "unauthorized", message: "Нет доступа"}})
    |> halt()
  end
end
