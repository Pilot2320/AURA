defmodule Core.Repo.Migrations.AdminActions do
  use Ecto.Migration

  # #41: журнал модерации — кто, кого, когда, что и почему. Ник цели копируется: после удаления аккаунта профиля нет
  def change do
    create table(:admin_actions, primary_key: false) do
      add :id, :binary_id, primary_key: true
      add :actor_id, :binary_id, null: false
      add :target_id, :binary_id, null: false
      add :target_nickname, :string
      add :action, :string, null: false
      add :reason, :string, size: 500
      add :until, :utc_datetime_usec
      timestamps(type: :utc_datetime_usec, updated_at: false)
    end

    create index(:admin_actions, [:inserted_at])
  end
end
