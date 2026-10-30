defmodule Messaging.Files do
  require Logger
  @moduledoc "Файлы чата. Сначала локальная проекция из NATS, если её ещё нет — запрос в media."

  alias Messaging.Files.File
  alias Messaging.Repo

  def upsert(data) do
    now = DateTime.utc_now() |> DateTime.truncate(:microsecond)

    Repo.insert_all(
      "files",
      [
        %{
          id: Ecto.UUID.dump!(data["fileId"]),
          owner_id: Ecto.UUID.dump!(data["ownerId"]),
          kind: data["kind"],
          name: data["name"],
          url: data["url"],
          content_type: data["contentType"],
          size_bytes: data["sizeBytes"],
          inserted_at: now
        }
      ],
      on_conflict: :nothing,
      conflict_target: :id
    )

    :ok
  end

  def notes(files, inputs) do
    Enum.reduce_while(files, {:ok, []}, fn file, {:ok, acc} ->
      input = Enum.find(inputs, &(&1["file_id"] == file["fileId"])) || %{}
      note = input["note"]

      if is_nil(note) or (note == "voice" and file["kind"] in ["audio", "video"]) or
           (note == "circle" and file["kind"] == "video") do
        {:cont, {:ok, acc ++ [Map.put(file, "note", note)]}}
      else
        {:halt,
         {:error,
          %File{}
          |> Ecto.Changeset.change()
          |> Ecto.Changeset.add_error(:note, "Некорректный тип записи")}}
      end
    end)
  end

  def resolve([], _author_id), do: {:ok, []}

  def resolve(ids, author_id) do
    Enum.reduce_while(ids, {:ok, []}, fn id, {:ok, acc} ->
      case one(id, author_id) do
        {:ok, file} -> {:cont, {:ok, acc ++ [attachment(file)]}}
        error -> {:halt, error}
      end
    end)
  end

  defp one(id, author_id) do
    file =
      case Repo.get(File, id) do
        nil -> fetch_remote(id)
        found -> found
      end

    case file do
      %File{owner_id: ^author_id} = file -> {:ok, file}
      %File{} -> {:error, :forbidden}
      nil -> {:error, :not_found}
      {:error, _} = error -> error
    end
  end

  defp fetch_remote(id) do
    base = Application.fetch_env!(:messaging, :media_url)
    token = Application.fetch_env!(:messaging, :internal_token)

    case Req.get(base <> "/internal/files/" <> id,
           headers: [{"x-internal-token", token}, {"x-forwarded-proto", "https"}]
         ) do
      {:ok, %{status: 200, body: body}} ->
        upsert(body)
        Repo.get(File, id)

      {:ok, %{status: 404}} ->
        nil

      {:ok, %{status: status}} ->
        Logger.error("Media file lookup #{id}: HTTP #{status} from #{base}")
        {:error, :unavailable}

      {:error, reason} ->
        Logger.error("Media file lookup #{id}: #{inspect(reason)} from #{base}")
        {:error, :unavailable}
    end
  end

  defp attachment(file) do
    %{
      "kind" => file.kind,
      "fileId" => file.id,
      "name" => file.name,
      "url" => file.url,
      "sizeBytes" => file.size_bytes,
      "contentType" => file.content_type
    }
  end
end
