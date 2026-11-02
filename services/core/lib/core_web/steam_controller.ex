defmodule CoreWeb.SteamController do
  use CoreWeb, :controller
  action_fallback CoreWeb.FallbackController

  def link(conn, _) do
    with {:ok, value} <- Core.Steam.saved_link(conn.assigns.current_user_id),
         do: json(conn, value)
  end

  def update(conn, params) do
    with {:ok, value} <-
           Core.Steam.link(
             conn.assigns.current_user_id,
             params["steam_id"],
             Map.get(params, "shared", true)
           ) do
      json(conn, value)
    end
  end

  def delete(conn, _) do
    with {:ok, value} <- Core.Steam.unlink(conn.assigns.current_user_id), do: json(conn, value)
  end

  def show(conn, %{"id" => "me"} = params),
    do: show(conn, Map.put(params, "id", conn.assigns.current_user_id))

  def show(conn, %{"id" => id} = params) do
    with {:ok, value} <-
           Core.Steam.show(id, conn.assigns.current_user_id, Map.get(params, "offset", 0)) do
      if id == conn.assigns.current_user_id and not value["stale"],
        do: Core.Economy.activity(id, "steam", to_string(Core.Economy.day()))

      json(conn, value)
    end
  end
end
