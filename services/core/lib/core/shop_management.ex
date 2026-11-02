defmodule Core.ShopManagement do
  import Core.EconomyDB
  @retired ~w(sound_pack animation_pack nickname_style)
  def retired_categories, do: @retired

  def batch(actor, attrs, key) do
    if Core.ShopPermissions.allowed?(actor) do
      Core.Economy.operation(actor, key, {"shop_batch", attrs}, fn ->
        entries = attrs["items"]
        check!(is_list(entries) and length(entries) in 1..1000, :invalid_economy_request)
        check!(Enum.all?(entries, &is_map/1), :invalid_economy_request)

        for entry <- entries do
          Core.ShopCatalog.valid_slug!(entry["id"])

          check!(
            is_integer(entry["expected_revision"]) and entry["expected_revision"] > 0,
            :invalid_economy_request
          )
        end

        check!(
          length(Enum.uniq_by(entries, & &1["id"])) == length(entries),
          :invalid_economy_request
        )

        action = attrs["action"]
        check!(action in ~w(update delete), :invalid_economy_request)
        changes = attrs["changes"] || %{}

        check!(
          is_map(changes) and Map.keys(changes) -- ~w(price enabled) == [],
          :invalid_economy_request
        )

        check!(action == "delete" or map_size(changes) > 0, :invalid_economy_request)

        if action == "update" and changes["enabled"] == false,
          do: prune_cases!(Enum.map(entries, & &1["id"]), actor)

        for entry <- Enum.sort_by(entries, & &1["id"]) do
          old =
            one("SELECT * FROM shop_items WHERE id=$1 AND deleted=false FOR UPDATE", [entry["id"]])

          check!(old != nil, :not_found)
          check!(old["revision"] == entry["expected_revision"], :catalog_changed)

          if action == "delete" do
            query(
              "UPDATE shop_items SET enabled=false,deleted=true,revision=revision+1,updated_at=now() WHERE id=$1",
              [old["id"]]
            )

            audit!(
              actor,
              "item_delete",
              old["id"],
              old,
              one("SELECT * FROM shop_items WHERE id=$1", [old["id"]])
            )
          else
            Core.Shop.save_catalog!(
              actor,
              "item",
              old["id"],
              Map.put(changes, "expected_revision", old["revision"])
            )
          end
        end

        if action == "delete", do: prune_cases!(Enum.map(entries, & &1["id"]), actor)
        %{"changed" => Enum.map(entries, & &1["id"])}
      end)
    else
      {:error, :forbidden}
    end
  end

  def grant(actor, item_id, attrs, key) do
    if Core.ShopPermissions.allowed?(actor) do
      Core.Economy.operation(actor, key, {"shop_grant", item_id, attrs}, fn ->
        nickname = attrs["nickname"]
        check!(is_binary(nickname) and byte_size(nickname) in 1..200, :invalid_economy_request)

        recipient =
          one("SELECT id::text,nickname FROM profiles WHERE nickname=$1", [String.trim(nickname)])

        check!(recipient != nil, :not_found)
        Core.Economy.account!(recipient["id"])
        item = one("SELECT * FROM shop_items WHERE id=$1 AND deleted=false", [item_id])
        check!(item != nil and item["category"] not in @retired, :not_found)

        owned =
          one("SELECT id::text FROM shop_inventory WHERE user_id=$1 AND item_id=$2 LIMIT 1", [
            uuid(recipient["id"]),
            item_id
          ])

        inventory =
          if owned,
            do: owned["id"],
            else: Core.Shop.grant!(recipient["id"], item_id, "admin:" <> actor <> ":" <> key)

        result = %{
          "inventoryId" => inventory,
          "recipientId" => recipient["id"],
          "nickname" => recipient["nickname"],
          "itemId" => item_id,
          "alreadyOwned" => owned != nil
        }

        audit!(actor, "item_grant", item_id, nil, result)
        result
      end)
    else
      {:error, :forbidden}
    end
  end

  def retire_effects! do
    ids =
      rows("SELECT id FROM shop_items WHERE category=ANY($1)", [@retired]) |> Enum.map(& &1["id"])

    query(
      "UPDATE shop_items SET enabled=false,revision=revision+1,updated_at=now() WHERE category=ANY($1) AND enabled=true",
      [@retired]
    )

    prune_cases!(ids)
  end

  def prune_cases!(ids, actor \\ nil) do
    for box <- rows("SELECT * FROM shop_cases ORDER BY id FOR UPDATE") do
      pool = Enum.reject(box["pool"], &(&1["item_id"] in ids))

      if pool != box["pool"] do
        # Keep the last pool on a disabled empty case for history/admin validation.
        saved =
          one(
            "UPDATE shop_cases SET pool=$2,enabled=$3,revision=revision+1,updated_at=now() WHERE id=$1 RETURNING *",
            [
              box["id"],
              if(pool == [], do: box["pool"], else: pool),
              box["enabled"] and pool != []
            ]
          )

        if actor, do: audit!(actor, "case_prune", box["id"], box, saved)
      end
    end
  end

  defp audit!(actor, action, target, before, after_value) do
    query("INSERT INTO shop_audit(actor_id,action,target,before,after) VALUES($1,$2,$3,$4,$5)", [
      uuid(actor),
      action,
      target,
      json(before),
      json(after_value)
    ])
  end

  defp json(value), do: value |> Jason.encode!() |> Jason.decode!()
end
