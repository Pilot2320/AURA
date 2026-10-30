defmodule Media.Files.File do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "files" do
    field :owner_id, :binary_id
    field :kind, :string
    field :name, :string
    field :content_type, :string
    field :size_bytes, :integer
    field :storage_key, :string
    timestamps(type: :utc_datetime_usec, updated_at: false)
  end
end

defmodule Media.Files do
  @moduledoc """
  Фото и видео для чата. Байты лежат на диске сервиса (каталог priv/uploads).
  MinIO из docker-compose можно подключить позже тем же storage_key, не меняя API.
  """

  alias Media.Files.File
  alias Media.Repo

  @images %{
    "image/jpeg" => "image",
    "image/png" => "image",
    "image/webp" => "image",
    "image/gif" => "image"
  }
  @videos %{"video/mp4" => "video", "video/webm" => "video", "video/quicktime" => "video"}
  @audio Map.new(~w(audio/webm audio/ogg audio/mp4 audio/mpeg), &{&1, "audio"})
  @types @images |> Map.merge(@videos) |> Map.merge(@audio)
  @image_limit 20_000_000
  @video_limit 100_000_000

  def store(owner_id, %Plug.Upload{} = upload, reservation) do
    content_type =
      (upload.content_type || "application/octet-stream")
      |> String.split(";")
      |> hd()
      |> String.trim()

    stat = Elixir.File.stat!(upload.path)

    cond do
      not Map.has_key?(@types, content_type) ->
        {:error, type_changeset()}

      not Media.FileType.matches?(upload.path, content_type) ->
        {:error, type_changeset()}

      @types[content_type] == "image" and stat.size > @image_limit ->
        {:error, size_changeset("Фото больше 20 МБ")}

      @types[content_type] == "video" and stat.size > @video_limit ->
        {:error, size_changeset("Видео больше 100 МБ")}

      @types[content_type] == "audio" and stat.size > @image_limit ->
        {:error, size_changeset("Аудио больше 20 МБ")}

      true ->
        id = Ecto.UUID.generate()
        key = id
        dest = path(key)
        Elixir.File.mkdir_p!(Path.dirname(dest))
        Elixir.File.cp!(upload.path, dest)

        result =
          Repo.transaction(fn ->
            Media.UploadBudget.commit(reservation, owner_id, stat.size)

            %File{}
            |> Ecto.Changeset.change(%{
              id: id,
              owner_id: owner_id,
              kind: @types[content_type],
              name: upload.filename || "file",
              content_type: content_type,
              size_bytes: stat.size,
              storage_key: key
            })
            |> Repo.insert!()
          end)

        case result do
          {:ok, file} ->
            Media.Events.publish_uploaded(file)
            {:ok, file}

          error ->
            Elixir.File.rm(dest)
            error
        end
    end
  end

  def get(id), do: Repo.get(File, id)

  def path(%File{storage_key: key}), do: path(key)
  def path(key), do: Path.join(Application.fetch_env!(:media, :upload_dir), key)

  @doc "Подписанная ссылка на файл (см. AuraCommon.FileUrl)"
  def signed_url(id),
    do: AuraCommon.FileUrl.sign(id, Application.fetch_env!(:media, :internal_token))

  @doc "Ссылка на файл подписана и не просрочена"
  def signed?(id, expires, sig),
    do:
      AuraCommon.FileUrl.valid?(id, expires, sig, Application.fetch_env!(:media, :internal_token))

  def public(file) do
    %{
      "fileId" => file.id,
      "ownerId" => file.owner_id,
      "kind" => file.kind,
      "name" => file.name,
      "url" => signed_url(file.id),
      "contentType" => file.content_type,
      "sizeBytes" => file.size_bytes
    }
  end

  defp type_changeset do
    %File{}
    |> Ecto.Changeset.change(%{})
    |> Ecto.Changeset.add_error(
      :file,
      "Можно прикрепить фото, видео (MP4, WebM) или аудио (WebM, Ogg, MP4, MP3)"
    )
  end

  defp size_changeset(message) do
    %File{}
    |> Ecto.Changeset.change(%{})
    |> Ecto.Changeset.add_error(:file, message)
  end
end
