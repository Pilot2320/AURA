defmodule Messaging.Places do
  import Ecto.Query
  alias Messaging.Places.Place
  alias Messaging.Repo

  def list(chat_id, user_id) do
    with :ok <- access(chat_id, user_id) do
      {:ok,
       from(p in Place, where: p.chat_id == ^chat_id, order_by: [desc: p.inserted_at])
       |> Repo.all()
       |> Enum.map(&present/1)}
    end
  end

  def create(chat_id, user_id, attrs) do
    with :ok <- access(chat_id, user_id),
         {:ok, photos} <- photos(attrs, user_id, []),
         {:ok, place} <-
           %Place{chat_id: chat_id, created_by: user_id}
           |> Place.changeset(attrs)
           |> Ecto.Changeset.put_change(:photos, photos)
           |> Repo.insert() do
      changed(place)
      {:ok, present(place)}
    end
  end

  def update(id, user_id, attrs) do
    with {:ok, id} <- Ecto.UUID.cast(id),
         %Place{} = place <- Repo.get(Place, id),
         :ok <- access(place.chat_id, user_id),
         {:ok, photos} <- photos(attrs, user_id, place.photos),
         {:ok, saved} <-
           place
           |> Place.changeset(attrs)
           |> Ecto.Changeset.put_change(:photos, photos)
           |> Repo.update() do
      changed(saved)
      {:ok, present(saved)}
    else
      :error -> {:error, :not_found}
      nil -> {:error, :not_found}
      error -> error
    end
  end

  def delete(id, user_id) do
    with {:ok, id} <- Ecto.UUID.cast(id),
         %Place{} = place <- Repo.get(Place, id),
         :ok <- access(place.chat_id, user_id),
         {:ok, _} <- Repo.delete(place) do
      MessagingWeb.Endpoint.broadcast!("channel:" <> place.chat_id, "place:changed", %{
        deleted: id,
        chatId: place.chat_id
      })

      :ok
    else
      :error -> {:error, :not_found}
      nil -> {:error, :not_found}
      error -> error
    end
  end

  defp access(chat_id, user_id) do
    if match?({:ok, _}, Ecto.UUID.cast(chat_id)) and
         Messaging.Membership.can_write?(user_id, chat_id) and
         match?(
           %{kind: kind} when kind in ["text", "dm"],
           Repo.get(Messaging.Directory.Channel, chat_id)
         ),
       do: :ok,
       else: {:error, :forbidden}
  end

  defp photos(attrs, user_id, existing) do
    case Map.fetch(attrs, "photos") do
      :error ->
        {:ok, existing}

      {:ok, list} when is_list(list) and length(list) <= 4 ->
        ids = Enum.map(list, fn image -> if is_map(image), do: image["file_id"], else: nil end)

        if Enum.all?(ids, &(is_binary(&1) and match?({:ok, _}, Ecto.UUID.cast(&1)))) do
          Enum.reduce_while(ids, {:ok, []}, fn id, {:ok, acc} ->
            result =
              case Enum.find(existing, &(&1["fileId"] == id)) do
                nil -> Messaging.Files.resolve([id], user_id)
                trusted -> {:ok, [trusted]}
              end

            case result do
              {:ok, [%{"kind" => "image"} = file]} -> {:cont, {:ok, acc ++ [file]}}
              {:ok, _} -> {:halt, invalid_photos()}
              error -> {:halt, error}
            end
          end)
        else
          invalid_photos()
        end

      _ ->
        invalid_photos()
    end
  end

  defp invalid_photos,
    do:
      {:error,
       %Place{}
       |> Ecto.Changeset.change()
       |> Ecto.Changeset.add_error(:photos, "До четырёх своих фотографий")}

  def present(place) do
    %{
      id: place.id,
      chatId: place.chat_id,
      createdBy: place.created_by,
      title: place.title,
      category: place.category,
      status: place.status,
      address: place.address,
      note: place.note,
      link: place.link,
      rating: place.rating,
      plannedAt: place.planned_at,
      photos:
        Enum.map(place.photos, fn photo ->
          Map.put(
            photo,
            "url",
            AuraCommon.FileUrl.sign(
              photo["fileId"],
              Application.fetch_env!(:messaging, :internal_token)
            )
          )
        end),
      createdAt: place.inserted_at,
      updatedAt: place.updated_at
    }
    |> Enum.reject(fn {_, value} -> is_nil(value) end)
    |> Map.new()
  end

  defp changed(place),
    do:
      MessagingWeb.Endpoint.broadcast!("channel:" <> place.chat_id, "place:changed", %{
        place: present(place)
      })
end
