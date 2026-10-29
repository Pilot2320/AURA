defmodule CoreWeb.Plugs.RequireTeam do
  @moduledoc "Только разработчики AURA (Core.Team, AURA_TEAM на сервере) — /admin/* (#41). Интерфейсу не доверяем"
  import Plug.Conn

  def init(opts), do: opts

  def call(conn, _opts) do
    if Core.Team.member?(conn.assigns[:current_user_id]) do
      conn
    else
      conn
      |> put_status(403)
      |> Phoenix.Controller.json(%{error: %{code: "forbidden", message: "Недостаточно прав"}})
      |> halt()
    end
  end
end
