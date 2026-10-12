defmodule CoreWeb.Plugs.OptionalAuth do
  import Plug.Conn

  def init(opts), do: opts

  def call(conn, _opts) do
    case get_req_header(conn, "authorization") do
      ["Bearer " <> token] ->
        case Core.Auth.verify(token) do
          {:ok, %{user_id: user_id} = claims} ->
            conn |> assign(:current_user_id, user_id) |> assign(:claims, claims)

          _ ->
            assign(conn, :current_user_id, nil)
        end

      _ ->
        assign(conn, :current_user_id, nil)
    end
  end
end
