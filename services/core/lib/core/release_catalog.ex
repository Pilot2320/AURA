defmodule Core.ReleaseCatalog do
  @moduledoc "Versioned catalogue of artwork and effects implemented by frontend 3.0.0."
  import Core.EconomyDB

  @cases [
    {"basic", "Мэйк ап", 50, false, %{"blue" => 40, "pink" => 30, "gold" => 20, "red" => 10}},
    {"pets", "Первый друг", 50, true, %{"blue" => 65, "pink" => 25, "gold" => 10}},
    {"premium", "Легендарный спутник", 500, true, %{"gold" => 70, "red" => 30}}
  ]

  def items do
    :core
    |> :code.priv_dir()
    |> Path.join("release_catalog_v1.json")
    |> File.read!()
    |> Jason.decode!()
  end

  # Called inside the bootstrap/migration transaction. Never rewrite purchased IDs.
  def install! do
    query("SELECT pg_advisory_xact_lock(42650014)")
    stock = Enum.reject(items(), &(&1["category"] in Core.ShopManagement.retired_categories()))
    registry = Map.new(stock, &{definition_key(&1), &1})

    for item <- stock do
      query(
        "INSERT INTO shop_items(id,category,rarity,name,price,definition) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING",
        Enum.map(~w(id category rarity name price definition), &item[&1])
      )
    end

    all = rows("SELECT * FROM shop_items ORDER BY id")
    retired = for item <- all, item["enabled"] and not supported?(item, registry), do: item["id"]

    if retired != [] do
      query(
        "UPDATE shop_items SET enabled=false,revision=revision+1,updated_at=now() WHERE id=ANY($1)",
        [retired]
      )
    end

    enabled =
      Map.new(Enum.filter(all, &(&1["enabled"] and &1["id"] not in retired)), &{&1["id"], &1})

    eligible = for item <- stock, enabled[item["id"]], do: enabled[item["id"]]

    for {id, name, price, pets?, weights} <- @cases do
      candidates =
        Enum.filter(
          eligible,
          &(&1["category"] == "pet" == pets? and Map.has_key?(weights, &1["rarity"]))
        )

      counts = Enum.frequencies_by(candidates, & &1["rarity"])
      check!(Enum.all?(Map.keys(weights), &Map.has_key?(counts, &1)), :invalid_case_pool)

      scale =
        Enum.reduce(Map.values(counts), 1, fn n, acc -> div(acc * n, Integer.gcd(acc, n)) end)

      pool =
        Enum.map(
          candidates,
          &%{
            "item_id" => &1["id"],
            "weight" => weights[&1["rarity"]] * div(scale, counts[&1["rarity"]])
          }
        )
        |> Enum.sort_by(& &1["item_id"])

      check!(length(pool) in 1..500, :invalid_case_pool)

      query(
        "INSERT INTO shop_cases(id,name,price,pool) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,price=EXCLUDED.price,pool=EXCLUDED.pool,revision=shop_cases.revision+1,updated_at=now() WHERE (shop_cases.name,shop_cases.price,shop_cases.pool) IS DISTINCT FROM (EXCLUDED.name,EXCLUDED.price,EXCLUDED.pool)",
        [id, name, price, pool]
      )
    end

    # Clean custom active cases too; an empty case is disabled for admin repair.
    for box <-
          rows(
            "SELECT * FROM shop_cases WHERE enabled=true AND id NOT IN ('basic','pets','premium')"
          ) do
      pool = Enum.filter(box["pool"], &Map.has_key?(enabled, &1["item_id"]))

      if pool != box["pool"] do
        query(
          "UPDATE shop_cases SET enabled=$2,pool=$3,revision=revision+1,updated_at=now() WHERE id=$1",
          [box["id"], pool != [], if(pool == [], do: box["pool"], else: pool)]
        )
      end
    end

    :ok
  end

  defp supported?(item, registry) do
    case registry[definition_key(item)] do
      nil ->
        supported_pixel?(item)

      known ->
        item["category"] == known["category"] and item["rarity"] == known["rarity"] and
          (item["category"] != "pet" or
             item["definition"]["species"] == known["definition"]["species"])
    end
  end

  defp definition_key(item) do
    definition = item["definition"]
    key = definition["renderer_key"]
    if key == "pet-collection-v1", do: {key, get_in(definition, ["assets", "art"])}, else: key
  end

  defp supported_pixel?(
         %{"category" => "pet", "definition" => %{"renderer_key" => "pet-pixel-v1"} = definition} =
           item
       ) do
    with project when is_binary(project) <- get_in(definition, ["assets", "project"]),
         [_, id] <- Regex.run(~r"^/api/shop/pet-resources/([0-9a-f-]{36})/project$", project),
         {:ok, _} <- Ecto.UUID.cast(id),
         true <-
           get_in(definition, ["assets", "poster"]) == "/api/shop/pet-resources/#{id}/portrait",
         row when not is_nil(row) <-
           one("SELECT project FROM shop_pet_publications WHERE id=$1", [uuid(id)]) do
      get_in(row, ["project", "metadata", "rarity"]) == item["rarity"]
    else
      _ -> false
    end
  end

  defp supported_pixel?(_), do: false
end
