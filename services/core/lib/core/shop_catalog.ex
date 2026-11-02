defmodule Core.ShopCatalog do
  import Core.EconomyDB
  @categories ~w(avatar avatar_frame theme sound_pack animation_pack nickname_style pet)
  @rarities ~w(blue pink red gold)
  def categories, do: @categories
  def rarities, do: @rarities

  def seed! do
    # Insert-only, so a later deploy cannot overwrite administrative configuration.
    for {rarity, rank} <- Enum.with_index(@rarities),
        category <- @categories -- ["avatar"],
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
          {"basic", 50, %{"blue" => 40, "pink" => 30, "red" => 20, "gold" => 10}, 0},
          {"premium", 500, %{"red" => 70, "gold" => 30}, 100},
          {"pets", 50, %{"blue" => 65, "pink" => 25, "red" => 10}, 100}
        ] do
      eligible =
        Enum.filter(items, fn item ->
          Map.get(weights, item["rarity"], 0) > 0 and
            pet_percent == 100 == (item["category"] == "pet")
        end)

      counts = Enum.frequencies_by(eligible, & &1["rarity"])
      check!(Enum.all?(Map.keys(weights), &Map.has_key?(counts, &1)), :invalid_case_pool)

      scale =
        Enum.reduce(Map.values(counts), 1, fn n, acc -> div(acc * n, Integer.gcd(acc, n)) end)

      pool =
        for item <- eligible do
          %{
            "item_id" => item["id"],
            "weight" => weights[item["rarity"]] * div(scale, counts[item["rarity"]])
          }
        end

      query(
        "INSERT INTO shop_cases(id,name,price,pool) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
        [
          id,
          %{"basic" => "Мэйк ап", "premium" => "Легендарный спутник", "pets" => "Первый друг"}[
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

    if category == "avatar" do
      renderer =
        Enum.find(avatar_renderers(), &(&1["renderer_key"] == definition["renderer_key"]))

      check!(renderer != nil and renderer["rarity"] == rarity, :invalid_asset)

      check!(
        Map.get(definition, "assets", renderer["assets"]) == renderer["assets"],
        :invalid_asset
      )
    end

    assets = Map.get(definition, "assets", %{})
    check!(is_map(assets) and map_size(assets) <= 30, :invalid_economy_request)

    for {key, url} <- assets do
      valid_slug!(key)
      check!(safe_asset?(url) or pixel_asset?(definition, category, url), :invalid_asset)
    end

    %{
      "id" => id,
      "category" => category,
      "rarity" => rarity,
      "name" => name,
      "price" => price,
      "enabled" => enabled,
      "definition" =>
        if(category == "avatar",
          do:
            Map.put(
              definition,
              "assets",
              Enum.find(avatar_renderers(), &(&1["renderer_key"] == definition["renderer_key"]))[
                "assets"
              ]
            ),
          else: definition
        )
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

  def avatar_renderers do
    :core
    |> :code.priv_dir()
    |> Path.join("avatar_renderers.json")
    |> File.read!()
    |> Jason.decode!()
  end

  defp pixel_asset?(definition, "pet", url) when is_binary(url) do
    definition["renderer_key"] == "pet-pixel-v1" and
      Regex.match?(~r"^/api/shop/pet-resources/[0-9a-f-]{36}/(project|portrait)$", url)
  end

  defp pixel_asset?(_, _, _), do: false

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
