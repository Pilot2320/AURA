defmodule Media.Repo.Migrations.CreateMedia do
  use Ecto.Migration

  def change do
    create table(:files, primary_key: false) do
      add :id, :binary_id, primary_key: true
      add :owner_id, :binary_id, null: false
      add :kind, :string, null: false
      add :name, :text, null: false
      add :content_type, :text, null: false
      add :size_bytes, :integer, null: false
      add :storage_key, :text, null: false
      timestamps(type: :utc_datetime_usec, updated_at: false)
    end

    # Наметка под публичные эфиры. Заполним, когда подключим LiveKit Ingress.
    create table(:streams, primary_key: false) do
      add :id, :binary_id, primary_key: true
      add :guild_id, :binary_id, null: false
      add :host_id, :binary_id, null: false
      add :chat_channel_id, :binary_id
      add :title, :text, null: false
      add :status, :string, null: false, default: "idle"
      add :livekit_room, :text
      add :viewer_count, :integer, null: false, default: 0
      timestamps(type: :utc_datetime_usec)
    end

    create index(:streams, [:guild_id, :status])
  end
end
