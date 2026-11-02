defmodule Core.Shop do
  import Core.EconomyDB
  alias Core.Economy

  def bootstrap do
    if is_nil(one("SELECT id FROM shop_cases WHERE id='basic'")),
      do: transaction(&Core.ShopCatalog.seed!/0),
      else: {:ok, :ready}
  end

  def catalog do
    bootstrap()

    %{
      "items" => rows("SELECT * FROM shop_items WHERE enabled=true ORDER BY category,rarity,id"),
      "cases" =>
        Enum.map(rows("SELECT * FROM shop_cases WHERE enabled=true ORDER BY price,id"), &odds/1)
    }
  end

  def odds(box),
    do:
      Map.put(box, "odds", %{
        "denominator" => Enum.sum(Enum.map(box["pool"], & &1["weight"])),
        "entries" => box["pool"]
      })

  def inventory(user, before_id \\ nil) do
    cursor =
      if match?({:ok, _}, Ecto.UUID.cast(before_id)),
        do: before_id,
        else: "ffffffff-ffff-ffff-ffff-ffffffffffff"

    rows(
      "SELECT i.id::text AS \"inventoryId\",i.item_id AS \"itemId\",i.acquired_at AS \"acquiredAt\",i.source,s.category,s.rarity,s.name,s.definition FROM shop_inventory i JOIN shop_items s ON s.id=i.item_id WHERE i.user_id=$1 AND i.id<$2 ORDER BY i.id DESC LIMIT 100",
      [uuid(user), uuid(cursor)]
    )
  end

  def equipped(user) do
    rows(
      "SELECT e.category,i.id::text AS \"inventoryId\",s.id AS \"itemId\",s.rarity,s.name,s.definition FROM shop_equipment e JOIN shop_inventory i ON i.id=e.inventory_id JOIN shop_items s ON s.id=i.item_id WHERE e.user_id=$1 ORDER BY e.category",
      [uuid(user)]
    )
  end

  def preferences(user),
    do:
      one("SELECT pets_enabled AS \"petsEnabled\" FROM shop_preferences WHERE user_id=$1", [
        uuid(user)
      ]) || %{"petsEnabled" => true}

  def purchase(user, item_id, key, revision) do
    with {:ok, _} <- Economy.ensure(user) do
      Economy.operation(user, key, {"purchase", item_id, revision}, fn ->
        item = one("SELECT * FROM shop_items WHERE id=$1", [item_id])
        check!(item != nil and item["enabled"] and not item["deleted"], :not_found)
        check!(revision == item["revision"], :catalog_changed)

        check!(
          is_nil(
            one("SELECT id FROM shop_inventory WHERE user_id=$1 AND item_id=$2 LIMIT 1", [
              uuid(user),
              item_id
            ])
          ),
          :already_owned
        )

        balance = Economy.change!(user, -item["price"], "purchase", key)

        %{
          "balance" => balance,
          "inventoryId" => grant!(user, item_id, "purchase:" <> key),
          "item" => item
        }
      end)
    end
  end

  def open(user, case_id, key, revision) do
    with {:ok, _} <- Economy.ensure(user) do
      Economy.operation(user, key, {"case", case_id, revision}, fn ->
        box = one("SELECT * FROM shop_cases WHERE id=$1", [case_id])
        check!(box != nil and box["enabled"], :not_found)
        check!(box["revision"] == revision, :catalog_changed)

        for entry <- box["pool"] do
          item = one("SELECT enabled FROM shop_items WHERE id=$1", [entry["item_id"]])
          check!(item != nil and item["enabled"], :invalid_case_pool)
        end

        balance = Economy.change!(user, -box["price"], "case_open", key)
        item_id = Core.ShopRandom.pick(box["pool"])

        owned =
          one(
            "SELECT id::text FROM shop_inventory WHERE user_id=$1 AND item_id=$2 ORDER BY acquired_at,id LIMIT 1",
            [uuid(user), item_id]
          )

        refund = if owned, do: div(box["price"], 2), else: 0

        balance =
          if refund > 0,
            do: Economy.change!(user, refund, "case_duplicate_refund", key),
            else: balance

        inventory_id =
          if owned, do: owned["id"], else: grant!(user, item_id, "case:" <> case_id <> ":" <> key)

        %{
          "balance" => balance,
          "inventoryId" => inventory_id,
          "duplicate" => owned != nil,
          "refund" => refund,
          "caseId" => case_id,
          "caseRevision" => revision,
          "item" => one("SELECT * FROM shop_items WHERE id=$1", [item_id]),
          "odds" => odds(box)["odds"]
        }
      end)
    end
  end

  def equip(user, category, inventory_id, key) do
    result =
      Economy.operation(user, key, {"equip", category, inventory_id}, fn ->
        check!(category in Core.ShopCatalog.categories(), :invalid_economy_request)

        if is_nil(inventory_id) do
          query("DELETE FROM shop_equipment WHERE user_id=$1 AND category=$2", [
            uuid(user),
            category
          ])
        else
          owned =
            one(
              "SELECT i.id FROM shop_inventory i JOIN shop_items s ON s.id=i.item_id WHERE i.id=$1 AND i.user_id=$2 AND s.category=$3",
              [uuid(inventory_id), uuid(user), category]
            )

          check!(owned != nil, :forbidden)

          query(
            "INSERT INTO shop_equipment(user_id,category,inventory_id) VALUES($1,$2,$3) ON CONFLICT(user_id,category) DO UPDATE SET inventory_id=EXCLUDED.inventory_id",
            [uuid(user), category, uuid(inventory_id)]
          )
        end

        %{"equipped" => equipped(user)}
      end)

    if match?({:ok, _}, result),
      do: Core.Events.publish("user.updated", %{userId: user, appearanceChanged: true})

    result
  end

  def settings(user, enabled, key) when is_boolean(enabled) do
    Economy.operation(user, key, {"pets_enabled", enabled}, fn ->
      query(
        "INSERT INTO shop_preferences(user_id,pets_enabled) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET pets_enabled=EXCLUDED.pets_enabled",
        [uuid(user), enabled]
      )

      preferences(user)
    end)
  end

  def settings(_, _, _), do: {:error, :invalid_economy_request}

  def save(actor, kind, id, attrs, key) when kind in ["item", "case"] do
    if Core.ShopPermissions.allowed?(actor) do
      bootstrap()

      Economy.operation(actor, key, {"admin", kind, id, attrs}, fn ->
        save_catalog!(actor, kind, id, attrs)
      end)
    else
      {:error, :forbidden}
    end
  end

  @doc false
  def save_catalog!(actor, kind, id, attrs) do
    table = if kind == "item", do: "shop_items", else: "shop_cases"
    old = one("SELECT * FROM #{table} WHERE id=$1", [id])
    check!(is_nil(old) or old["deleted"] != true, :not_found)

    check!(
      attrs["expected_revision"] == if(old, do: old["revision"], else: 0),
      :catalog_changed
    )

    value =
      if kind == "item",
        do: Core.ShopCatalog.validate_item!(id, attrs, old),
        else: Core.ShopCatalog.validate_case!(id, attrs, old)

    if kind == "item" do
      if value["enabled"] == false do
        referenced =
          one("SELECT id FROM shop_cases WHERE enabled=true AND pool @> $1::jsonb LIMIT 1", [
            [%{"item_id" => id}]
          ])

        check!(is_nil(referenced), :item_in_active_case)
      end

      query(
        "INSERT INTO shop_items(id,category,rarity,name,price,enabled,definition) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,price=EXCLUDED.price,enabled=EXCLUDED.enabled,definition=EXCLUDED.definition,revision=shop_items.revision+1,updated_at=now()",
        Enum.map(~w(id category rarity name price enabled definition), &value[&1])
      )
    else
      query(
        "INSERT INTO shop_cases(id,name,price,enabled,pool) VALUES($1,$2,$3,$4,$5) ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,price=EXCLUDED.price,enabled=EXCLUDED.enabled,pool=EXCLUDED.pool,revision=shop_cases.revision+1,updated_at=now()",
        Enum.map(~w(id name price enabled pool), &value[&1])
      )
    end

    saved = one("SELECT * FROM #{table} WHERE id=$1", [id])
    old_json = if old, do: old |> Jason.encode!() |> Jason.decode!(), else: nil
    saved_json = saved |> Jason.encode!() |> Jason.decode!()

    query(
      "INSERT INTO shop_audit(actor_id,action,target,before,after) VALUES($1,$2,$3,$4,$5)",
      [uuid(actor), kind, id, old_json, saved_json]
    )

    saved
  end

  def admin_catalog(actor) do
    if Core.ShopPermissions.allowed?(actor) do
      bootstrap()

      {:ok,
       %{
         "items" =>
           rows(
             "SELECT * FROM shop_items WHERE deleted=false AND category NOT IN ('sound_pack','animation_pack','nickname_style') ORDER BY id"
           ),
         "cases" => Enum.map(rows("SELECT * FROM shop_cases ORDER BY id"), &odds/1)
       }}
    else
      {:error, :forbidden}
    end
  end

  def audit(actor, before_id) do
    if Core.ShopPermissions.allowed?(actor) do
      cursor =
        case Integer.parse(to_string(before_id || "9223372036854775807")) do
          {n, ""} when n > 0 and n <= 9_223_372_036_854_775_807 -> n
          _ -> 9_223_372_036_854_775_807
        end

      {:ok,
       rows(
         "SELECT id::text,actor_id::text,action,target,before,after,created_at FROM shop_audit WHERE id<$1 ORDER BY id DESC LIMIT 50",
         [cursor]
       )}
    else
      {:error, :forbidden}
    end
  end

  @doc false
  def grant!(user, item, source) do
    id = Ecto.UUID.generate()

    query("INSERT INTO shop_inventory(id,user_id,item_id,source) VALUES($1,$2,$3,$4)", [
      uuid(id),
      uuid(user),
      item,
      source
    ])

    id
  end
end
