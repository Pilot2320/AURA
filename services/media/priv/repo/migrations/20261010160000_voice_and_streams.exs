defmodule Media.Repo.Migrations.VoiceAndStreams do
  use Ecto.Migration

  def change do
    create table(:voice_participants, primary_key: false) do
      add :user_id, :binary_id, primary_key: true
      add :channel_id, :binary_id, null: false
      add :guild_id, :binary_id
      add :channel_name, :text, null: false, default: ""
      add :nickname, :text, null: false, default: ""
      add :muted, :boolean, null: false, default: false
      add :deafened, :boolean, null: false, default: false
      add :sharing_screen, :boolean, null: false, default: false
      add :joined_at, :utc_datetime_usec, null: false
    end

    create index(:voice_participants, [:channel_id])
    create index(:voice_participants, [:guild_id])

    alter table(:streams) do
      add :category, :text
      add :started_at, :utc_datetime_usec
      add :ended_at, :utc_datetime_usec
    end

    create table(:stream_follows, primary_key: false) do
      add :host_id, :binary_id, null: false
      add :follower_id, :binary_id, null: false
      timestamps(type: :utc_datetime_usec, updated_at: false)
    end

    create unique_index(:stream_follows, [:host_id, :follower_id])
    create index(:stream_follows, [:follower_id])
  end
end
