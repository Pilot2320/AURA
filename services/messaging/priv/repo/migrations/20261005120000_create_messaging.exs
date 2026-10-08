defmodule Messaging.Repo.Migrations.CreateMessaging do
  use Ecto.Migration

  def change do
    create table(:users, primary_key: false) do
      add :id, :binary_id, primary_key: true
      add :nickname, :text, null: false
      timestamps(type: :utc_datetime_usec)
    end

    create table(:guild_members, primary_key: false) do
      add :guild_id, :binary_id, null: false
      add :user_id, :binary_id, null: false
      add :role, :string, null: false
      timestamps(type: :utc_datetime_usec, updated_at: false)
    end

    create unique_index(:guild_members, [:guild_id, :user_id])

    create table(:channels, primary_key: false) do
      add :id, :binary_id, primary_key: true
      add :guild_id, :binary_id
      add :kind, :string, null: false
      timestamps(type: :utc_datetime_usec)
    end

    create table(:direct_channels, primary_key: false) do
      add :id, :binary_id, primary_key: true

      add :channel_id, references(:channels, type: :binary_id, on_delete: :delete_all),
        null: false

      add :user_a, :binary_id, null: false
      add :user_b, :binary_id, null: false
      add :last_message, :text
      add :last_message_at, :utc_datetime_usec
      timestamps(type: :utc_datetime_usec)
    end

    create unique_index(:direct_channels, [:user_a, :user_b])
    create unique_index(:direct_channels, [:channel_id])

    create table(:messages, primary_key: false) do
      add :id, :binary_id, primary_key: true

      add :channel_id, references(:channels, type: :binary_id, on_delete: :delete_all),
        null: false

      add :author_id, :binary_id, null: false
      add :text, :text, null: false, default: ""
      add :attachments, {:array, :map}, null: false, default: []
      add :edited_at, :utc_datetime_usec
      add :deleted_at, :utc_datetime_usec
      timestamps(type: :utc_datetime_usec)
    end

    create index(:messages, [:channel_id, :inserted_at])

    create table(:reactions, primary_key: false) do
      add :id, :binary_id, primary_key: true

      add :message_id, references(:messages, type: :binary_id, on_delete: :delete_all),
        null: false

      add :user_id, :binary_id, null: false
      add :key, :string, null: false
      timestamps(type: :utc_datetime_usec, updated_at: false)
    end

    create unique_index(:reactions, [:message_id, :user_id, :key])

    create table(:reads, primary_key: false) do
      add :channel_id, :binary_id, null: false
      add :user_id, :binary_id, null: false
      add :last_read_at, :utc_datetime_usec, null: false
    end

    create unique_index(:reads, [:channel_id, :user_id])

    create table(:files, primary_key: false) do
      add :id, :binary_id, primary_key: true
      add :owner_id, :binary_id, null: false
      add :kind, :string, null: false
      add :name, :text, null: false
      add :url, :text, null: false
      add :content_type, :text, null: false
      add :size_bytes, :integer, null: false
      timestamps(type: :utc_datetime_usec, updated_at: false)
    end
  end
end
