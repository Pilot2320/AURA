defmodule Core.Repo.Migrations.ShopManagementAndCatalogCleanup do
  use Ecto.Migration

  def up do
    alter table(:shop_items) do
      add :deleted, :boolean, null: false, default: false
    end

    execute(fn -> Core.ShopManagement.retire_effects!() end)
    execute(fn -> Core.ReleaseCatalog.install!() end)
  end

  def down do
    alter table(:shop_items) do
      remove :deleted
    end
  end
end
