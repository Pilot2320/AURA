defmodule CoreWeb.ShopController do
  use CoreWeb, :controller
  action_fallback CoreWeb.FallbackController
  def catalog(conn, _), do: json(conn, Core.Shop.catalog())

  def me(conn, params) do
    with {:ok, _} <- Core.Economy.ensure(user(conn)) do
      json(conn, %{
        items: Core.Shop.inventory(user(conn), params["before"]),
        equipped: Core.Shop.equipped(user(conn)),
        preferences: Core.Shop.preferences(user(conn))
      })
    end
  end

  def appearance(conn, %{"id" => "me"}), do: appearance(conn, %{"id" => user(conn)})

  def appearance(conn, %{"id" => id}) do
    with {:ok, _} <- Core.Accounts.get_user(id),
         do: json(conn, %{equipped: Core.Shop.equipped(id)})
  end

  def purchase(conn, %{"id" => id} = params),
    do: reply(conn, Core.Shop.purchase(user(conn), id, key(conn), params["revision"]))

  def open(conn, %{"id" => id} = params),
    do: reply(conn, Core.Shop.open(user(conn), id, key(conn), params["revision"]))

  def equip(conn, %{"category" => category} = params),
    do: reply(conn, Core.Shop.equip(user(conn), category, params["inventory_id"], key(conn)))

  def settings(conn, params),
    do: reply(conn, Core.Shop.settings(user(conn), params["pets_enabled"], key(conn)))

  def capabilities(conn, _),
    do: json(conn, %{manageShop: Core.ShopPermissions.allowed?(user(conn))})

  def admin(conn, _), do: reply(conn, Core.Shop.admin_catalog(user(conn)))

  def save_item(conn, %{"id" => id} = params),
    do: reply(conn, Core.Shop.save(user(conn), "item", id, Map.drop(params, ["id"]), key(conn)))

  def save_case(conn, %{"id" => id} = params),
    do: reply(conn, Core.Shop.save(user(conn), "case", id, Map.drop(params, ["id"]), key(conn)))

  def audit(conn, params), do: reply(conn, Core.Shop.audit(user(conn), params["before"]))

  def batch(conn, params),
    do: reply(conn, Core.ShopManagement.batch(user(conn), params, key(conn)))

  def grant(conn, %{"id" => id} = params),
    do:
      reply(conn, Core.ShopManagement.grant(user(conn), id, Map.delete(params, "id"), key(conn)))

  defp reply(conn, {:ok, value}), do: json(conn, value)
  defp reply(_, error), do: error
  defp user(conn), do: conn.assigns.current_user_id
  defp key(conn), do: List.first(get_req_header(conn, "idempotency-key"))
end
