defmodule Core.Repo.Migrations.GuardEconomyAccountDeletion do
  use Ecto.Migration

  def change do
    alter table(:auron_accounts) do
      add :closed, :boolean, null: false, default: false
    end
  end
end
