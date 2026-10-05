defmodule Core.Repo.Migrations.CreateCore do
  use Ecto.Migration

  def change do
    create table(:profiles, primary_key: false) do
      add :id, :binary_id, primary_key: true
      add :email, :text, null: false
      add :nickname, :text, null: false
      timestamps(type: :utc_datetime_usec)
    end

    create unique_index(:profiles, [:nickname])

    create table(:guilds, primary_key: false) do
      add :id, :binary_id, primary_key: true
      add :name, :text, null: false
      add :short, :text, null: false
      add :kind, :string, null: false
      add :owner_id, references(:profiles, type: :binary_id), null: false
      timestamps(type: :utc_datetime_usec)
    end

    create table(:memberships, primary_key: false) do
      add :id, :binary_id, primary_key: true
      add :guild_id, references(:guilds, type: :binary_id, on_delete: :delete_all), null: false
      add :user_id, references(:profiles, type: :binary_id), null: false
      add :role, :string, null: false
      timestamps(type: :utc_datetime_usec)
    end

    create unique_index(:memberships, [:guild_id, :user_id])

    create table(:channels, primary_key: false) do
      add :id, :binary_id, primary_key: true
      add :guild_id, references(:guilds, type: :binary_id, on_delete: :delete_all), null: false
      add :name, :text, null: false
      add :topic, :text
      add :kind, :string, null: false, default: "text"
      timestamps(type: :utc_datetime_usec)
    end

    create index(:channels, [:guild_id, :inserted_at])

    create table(:invites, primary_key: false) do
      add :id, :binary_id, primary_key: true
      add :guild_id, references(:guilds, type: :binary_id, on_delete: :delete_all), null: false
      add :code, :string, null: false
      add :created_by, :binary_id, null: false
      add :expires_at, :utc_datetime_usec, null: false
      timestamps(type: :utc_datetime_usec, updated_at: false)
    end

    create unique_index(:invites, [:code])

    create table(:relationships, primary_key: false) do
      add :id, :binary_id, primary_key: true
      add :requester_id, references(:profiles, type: :binary_id), null: false
      add :addressee_id, references(:profiles, type: :binary_id), null: false
      add :status, :string, null: false, default: "pending"
      timestamps(type: :utc_datetime_usec)
    end

    create unique_index(:relationships, [:requester_id, :addressee_id])
  end
end
