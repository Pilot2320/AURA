defmodule Core.PetProjects do
  require Logger
  import Core.EconomyDB
  @states ~w(idle walk voice sleep)
  @max_bytes 1_500_000

  def read(actor, id) do
    if Core.ShopPermissions.allowed?(actor) do
      case one(
             "SELECT id,project,revision,author_id::text,updated_at FROM shop_pet_projects WHERE id=$1",
             [id]
           ) do
        nil -> {:error, :not_found}
        value -> {:ok, value}
      end
    else
      {:error, :forbidden}
    end
  end

  def save(actor, id, attrs, key) do
    if Core.ShopPermissions.allowed?(actor) do
      stored_operation(actor, key, {"pet_project", id, attrs}, fn ->
        Core.ShopCatalog.valid_slug!(id)
        project = validate!(attrs["project"])

        old =
          one(
            "SELECT id,project,revision,author_id::text,updated_at FROM shop_pet_projects WHERE id=$1",
            [id]
          )

        check!(
          attrs["expected_revision"] == if(old, do: old["revision"], else: 0),
          :catalog_changed
        )

        saved =
          one(
            "INSERT INTO shop_pet_projects(id,project,author_id) VALUES($1,$2,$3) ON CONFLICT(id) DO UPDATE SET project=EXCLUDED.project,revision=shop_pet_projects.revision+1,author_id=EXCLUDED.author_id,updated_at=now() RETURNING id,project,revision,author_id::text,updated_at",
            [id, project, uuid(actor)]
          )

        audit!(actor, "pet_project", id, old, saved)
        saved
      end)
    else
      {:error, :forbidden}
    end
  end

  def publish(actor, id, attrs, key) do
    if Core.ShopPermissions.allowed?(actor) do
      Core.Shop.bootstrap()

      stored_operation(actor, key, {"pet_publish", id, attrs}, fn ->
        draft = one("SELECT * FROM shop_pet_projects WHERE id=$1", [id])
        check!(draft != nil, :not_found)
        check!(attrs["expected_project_revision"] == draft["revision"], :catalog_changed)
        project = validate!(draft["project"])
        publication = Ecto.UUID.generate()
        item_id = attrs["item_id"] || id
        Core.ShopCatalog.valid_slug!(item_id)
        existing = one("SELECT category FROM shop_items WHERE id=$1", [item_id])
        check!(is_nil(existing) or existing["category"] == "pet", :conflict)
        base = "/api/shop/pet-resources/" <> publication
        metadata = project["metadata"]
        sound_key = metadata["sound_key"] || "whale"

        definition = %{
          "renderer_key" => "pet-pixel-v1",
          "species" => "custom",
          "animated" => true,
          "sound_key" => sound_key,
          "assets" => %{"project" => base <> "/project", "poster" => base <> "/portrait"}
        }

        item =
          Core.Shop.save_catalog!(actor, "item", item_id, %{
            "expected_revision" => attrs["expected_revision"],
            "category" => "pet",
            "rarity" => metadata["rarity"],
            "name" => metadata["name"],
            "price" => metadata["price"],
            "enabled" => Map.get(attrs, "enabled", true),
            "definition" => definition
          })

        query(
          "INSERT INTO shop_pet_publications(id,project_id,project_revision,project,portrait,author_id) VALUES($1,$2,$3,$4,$5,$6)",
          [uuid(publication), id, draft["revision"], project, portrait(project), uuid(actor)]
        )

        result = %{
          "publicationId" => publication,
          "projectRevision" => draft["revision"],
          "item" => item
        }

        result =
          if attrs["add_to_inventory"] == true do
            owned =
              one("SELECT id::text FROM shop_inventory WHERE user_id=$1 AND item_id=$2 LIMIT 1", [
                uuid(actor),
                item_id
              ])

            inventory =
              if owned,
                do: owned["id"],
                else: Core.Shop.grant!(actor, item_id, "pet_create:" <> key)

            Map.put(result, "inventoryId", inventory)
          else
            result
          end

        audit!(actor, "pet_publish", id, nil, result)
        result
      end)
    else
      {:error, :forbidden}
    end
  end

  def resource(id, kind) when kind in ["project", "portrait"] do
    case Ecto.UUID.cast(id) do
      {:ok, _} ->
        case one("SELECT project,portrait FROM shop_pet_publications WHERE id=$1", [uuid(id)]) do
          nil -> {:error, :not_found}
          value -> {:ok, value[kind]}
        end

      _ ->
        {:error, :not_found}
    end
  end

  def validate!(project) do
    check!(
      is_map(project) and byte_size(Jason.encode!(project)) <= @max_bytes,
      :invalid_pet_project
    )

    check!(
      Enum.sort(Map.keys(project)) == ~w(animations format fps metadata),
      :invalid_pet_project
    )

    check!(
      project["format"] == "aura-pet-pixel-v1" and is_integer(project["fps"]) and
        project["fps"] in 1..12,
      :invalid_pet_project
    )

    metadata = project["metadata"]
    keys = if is_map(metadata), do: Enum.sort(Map.keys(metadata)), else: []

    check!(
      is_map(metadata) and
        (keys == ~w(description name price rarity) or
           keys == ~w(description name price rarity sound_key)),
      :invalid_pet_project
    )

    if metadata["sound_key"], do: Core.ShopCatalog.valid_slug!(metadata["sound_key"])

    check!(
      is_binary(metadata["name"]) and String.length(String.trim(metadata["name"])) in 1..100 and
        is_binary(metadata["description"]) and String.length(metadata["description"]) <= 500 and
        metadata["rarity"] in Core.ShopCatalog.rarities() and is_integer(metadata["price"]) and
        metadata["price"] in 1..1_000_000,
      :invalid_pet_project
    )

    animations = project["animations"]

    check!(
      is_map(animations) and Enum.sort(Map.keys(animations)) == Enum.sort(@states),
      :invalid_pet_project
    )

    for state <- @states do
      frames = animations[state]
      check!(is_list(frames) and length(frames) in 1..24, :invalid_pet_project)

      for frame <- frames do
        check!(
          is_map(frame) and Enum.sort(Map.keys(frame)) == ~w(grid id) and
            is_binary(frame["id"]) and String.length(frame["id"]) in 1..100,
          :invalid_pet_project
        )

        grid = frame["grid"]

        check!(
          is_list(grid) and length(grid) == 36 and
            Enum.all?(grid, fn row ->
              is_list(row) and length(row) == 32 and
                Enum.all?(row, fn cell ->
                  is_nil(cell) or (is_binary(cell) and Regex.match?(~r/^#[a-fA-F0-9]{6}$/, cell))
                end)
            end),
          :invalid_pet_project
        )
      end

      check!(length(Enum.uniq_by(frames, & &1["id"])) == length(frames), :invalid_pet_project)
    end

    project
  end

  # PNG from validated pixels only. No uploaded SVG, script or external renderer.
  defp portrait(project) do
    grid = hd(project["animations"]["idle"])["grid"]

    data =
      for row <- grid, into: <<>> do
        pixels =
          for cell <- row, into: <<>> do
            if cell,
              do: Base.decode16!(String.trim_leading(cell, "#"), case: :mixed) <> <<255>>,
              else: <<0, 0, 0, 0>>
          end

        <<0>> <> pixels
      end

    <<137, 80, 78, 71, 13, 10, 26, 10>> <>
      chunk("IHDR", <<32::32, 36::32, 8, 6, 0, 0, 0>>) <>
      chunk("IDAT", :zlib.compress(data)) <> chunk("IEND", <<>>)
  end

  defp chunk(kind, data),
    do: <<byte_size(data)::32>> <> kind <> data <> <<:erlang.crc32(kind <> data)::32>>

  defp audit!(actor, action, id, before, value) do
    query(
      "INSERT INTO shop_audit(actor_id,action,target,before,after) VALUES($1,$2,$3,$4,$5)",
      [uuid(actor), action, id, json(before), json(value)]
    )
  end

  defp json(value), do: value |> Jason.encode!() |> Jason.decode!()

  defp stored_operation(actor, key, payload, fun) do
    Core.Economy.operation(actor, key, payload, fun)
  rescue
    error in [Postgrex.Error, DBConnection.ConnectionError] ->
      Logger.error("Pet project storage unavailable: #{inspect(error.__struct__)}")
      {:error, :unavailable}
  end
end
