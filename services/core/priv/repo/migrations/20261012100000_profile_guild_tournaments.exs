defmodule Core.Repo.Migrations.ProfileGuildTournaments do
  use Ecto.Migration

  def change do
    alter table(:profiles) do
      add :color, :string
      add :bio, :text
      add :avatar_file_id, :binary_id
      add :banner_file_id, :binary_id
    end

    create table(:deleted_users, primary_key: false) do
      add :id, :binary_id, primary_key: true
      timestamps(type: :utc_datetime_usec, updated_at: false)
    end

    alter table(:guilds) do
      add :scene, :string
      add :icon_file_id, :binary_id
      add :banner_file_id, :binary_id
    end

    alter table(:memberships) do
      add :guild_nickname, :text
    end

    alter table(:invites) do
      add :uses, :integer, null: false, default: 0
    end

    create table(:tournaments, primary_key: false) do
      add :id, :binary_id, primary_key: true

      add :guild_id, references(:guilds, type: :binary_id, on_delete: :delete_all),
        null: false

      add :title, :text, null: false
      add :starts_at, :utc_datetime_usec, null: false
      add :teams_max, :integer, null: false
      add :prize, :text, null: false
      timestamps(type: :utc_datetime_usec)
    end

    create index(:tournaments, [:guild_id, :starts_at])

    create table(:tournament_entries, primary_key: false) do
      add :id, :binary_id, primary_key: true

      add :tournament_id, references(:tournaments, type: :binary_id, on_delete: :delete_all),
        null: false

      add :user_id, references(:profiles, type: :binary_id), null: false
      timestamps(type: :utc_datetime_usec, updated_at: false)
    end

    create unique_index(:tournament_entries, [:tournament_id, :user_id])
  end
end
