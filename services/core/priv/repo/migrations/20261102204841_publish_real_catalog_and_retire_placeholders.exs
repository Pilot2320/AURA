defmodule Core.Repo.Migrations.PublishRealCatalogAndRetirePlaceholders do
  use Ecto.Migration

  def up do
    execute(fn -> Core.ReleaseCatalog.install!() end)
  end

  def down do
    # Do not delete purchased items or resurrect unsupported stock on rollback.
    :ok
  end
end
