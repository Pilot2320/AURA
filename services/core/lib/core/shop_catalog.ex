defmodule Core.ShopCatalog do
  import Core.EconomyDB
  @categories ~w(avatar_frame theme sound_pack animation_pack nickname_style pet)
  @rarities ~w(blue pink red gold)
  def categories, do: @categories
  def rarities, do: @rarities

  def seed! do
    # Insert-only, so a later deploy cannot overwrite administrative configuration.
    for {rarity, rank} <- Enum.with_index(@rarities),
        category <- @categories,
        variant <-
          if(category == "pet",
            do: ~w(kitten puppy hamster fox piglet bunny hippo dragon),
            else: if(category == "avatar_frame", do: ["classic", "static"], else: ["classic"])
          ) do
      id = "#{category}-#{variant}-#{rarity}"

      definition = %{
        "renderer_key" => id,
        "animated" =>
          category in ["pet", "avatar_frame", "animation_pack"] and variant != "static",
        "species" => if(category == "pet", do: variant, else: nil),
        "sound_key" => if(category == "pet", do: "#{id}-voice", else: nil)
      }

      labels = %{
        "avatar_frame" => "Рамка",
        "theme" => "Тема",
        "sound_pack" => "Набор звуков",
        "animation_pack" => "Набор анимаций",
        "nickname_style" => "Оформление никнейма",
        "kitten" => "Котёнок",
        "puppy" => "Щенок",
        "hamster" => "Хомячок",
        "fox" => "Лисёнок",
        "piglet" => "Поросёнок",
        "bunny" => "Зайчонок",
        "hippo" => "Бегемотик",
        "dragon" => "Дракончик"
      }

      rarity_label =
        %{"blue" => "синий", "pink" => "розовый", "red" => "красный", "gold" => "золотой"}[rarity]

      label =
        labels[if(category == "pet", do: variant, else: category)] <>
          " · " <> rarity_label <> if(variant == "static", do: " · без анимации", else: "")

      query(
        "INSERT INTO shop_items(id,category,rarity,name,price,definition) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING",
        [
          id,
          category,
          rarity,
          label,
          Enum.at([40, 150, 400, 1000], rank) * if(category == "pet", do: 5, else: 1),
          definition
        ]
      )
    end

    items =
      rows(
        "SELECT id,category,rarity FROM shop_items WHERE id LIKE '%-classic-%' OR id LIKE 'avatar_frame-static-%' OR category='pet'"
      )

    for {id, price, weights, pet_percent} <- [
          {"basic", 10, %{"blue" => 9000, "pink" => 900, "red" => 99, "gold" => 1}, 1},
          {"premium", 50, %{"pink" => 8500, "red" => 1400, "gold" => 100}, 10},
          {"pets", 75, %{"blue" => 6000, "pink" => 3000, "red" => 700, "gold" => 300}, 100}
        ] do
      pool =
        for item <- items,
            Map.get(weights, item["rarity"], 0) > 0,
            pet_percent != 100 or item["category"] == "pet" do
          factor =
            if pet_percent == 100,
              do: 1,
              else:
                if(item["category"] == "pet", do: pet_percent * 6, else: (100 - pet_percent) * 8)

          %{"item_id" => item["id"], "weight" => weights[item["rarity"]] * factor}
        end

      query(
        "INSERT INTO shop_cases(id,name,price,pool) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
        [
          id,
          %{"basic" => "Обычный кейс", "premium" => "Премиальный кейс", "pets" => "Кейс питомцев"}[
            id
          ],
          price,
          pool
        ]
      )
    end

    :ok
  end

  def validate_item!(id, attrs, old) do
    valid_slug!(id)
    category = attrs["category"] || (old && old["category"])
    rarity = attrs["rarity"] || (old && old["rarity"])
    check!(category in @categories and rarity in @rarities, :invalid_economy_request)
    # Category/rarity are immutable: existing inventory keeps its meaning.
    check!(is_nil(old) or (old["category"] == category and old["rarity"] == rarity), :conflict)
    name = attrs["name"] || (old && old["name"])
    price = attrs["price"] || (old && old["price"])
    enabled = Map.get(attrs, "enabled", if(old, do: old["enabled"], else: true))
    definition = attrs["definition"] || (old && old["definition"]) || %{}

    check!(
      is_binary(name) and String.length(name) in 1..100 and is_integer(price) and
        price in 1..1_000_000 and is_boolean(enabled),
      :invalid_economy_request
    )

    check!(
      is_map(definition) and byte_size(Jason.encode!(definition)) <= 16000,
      :invalid_economy_request
    )

    check!(
      Map.keys(definition) -- ~w(renderer_key animated species sound_key assets) == [],
      :invalid_economy_request
    )

    valid_slug!(definition["renderer_key"])
    if definition["sound_key"], do: valid_slug!(definition["sound_key"])

    if Map.has_key?(definition, "animated"),
      do: check!(is_boolean(definition["animated"]), :invalid_economy_request)

    if category == "pet", do: valid_slug!(definition["species"])
    assets = Map.get(definition, "assets", %{})
    check!(is_map(assets) and map_size(assets) <= 30, :invalid_economy_request)

    for {key, url} <- assets do
      valid_slug!(key)
      check!(safe_asset?(url), :invalid_asset)
    end

    %{
      "id" => id,
      "category" => category,
      "rarity" => rarity,
      "name" => name,
      "price" => price,
      "enabled" => enabled,
      "definition" => definition
    }
  end

  def validate_case!(id, attrs, old) do
    valid_slug!(id)
    name = attrs["name"] || (old && old["name"])
    price = attrs["price"] || (old && old["price"])
    enabled = Map.get(attrs, "enabled", if(old, do: old["enabled"], else: true))
    pool = attrs["pool"] || (old && old["pool"])

    check!(
      is_binary(name) and String.length(name) in 1..100 and is_integer(price) and
        price in 1..1_000_000 and is_boolean(enabled),
      :invalid_economy_request
    )

    check!(is_list(pool) and length(pool) in 1..500, :invalid_case_pool)

    ids =
      Enum.map(pool, fn entry ->
        check!(
          is_map(entry) and is_binary(entry["item_id"]) and is_integer(entry["weight"]) and
            entry["weight"] in 1..1_000_000_000,
          :invalid_case_pool
        )

        item = one("SELECT enabled FROM shop_items WHERE id=$1", [entry["item_id"]])
        check!(item != nil and item["enabled"], :invalid_case_pool)
        entry["item_id"]
      end)

    check!(
      length(Enum.uniq(ids)) == length(ids) and
        Enum.sum(Enum.map(pool, & &1["weight"])) <= 1_000_000_000_000,
      :invalid_case_pool
    )

    %{
      "id" => id,
      "name" => name,
      "price" => price,
      "enabled" => enabled,
      "pool" => Enum.map(pool, &Map.take(&1, ["item_id", "weight"]))
    }
  end

  def valid_slug!(value),
    do:
      check!(
        is_binary(value) and Regex.match?(~r/^[a-z0-9][a-z0-9_-]{0,79}$/, value),
        :invalid_economy_request
      )

  defp safe_asset?(url) when is_binary(url) and byte_size(url) <= 2048 do
    uri = URI.parse(url)
    hosts = Application.get_env(:core, :shop_asset_hosts, [])

    (String.starts_with?(url, "/assets/") and not String.contains?(url, ["..", "\\", "%"]) and
       uri.host == nil and uri.query == nil and uri.fragment == nil) or
      (uri.scheme == "https" and uri.host in hosts and is_nil(uri.userinfo) and uri.port == 443 and
         is_nil(uri.fragment))
  end

  defp safe_asset?(_), do: false
end
