defmodule Core.Repo.Migrations.FrontendFeatures do
  use Ecto.Migration

  def change do
    alter table(:profiles) do
      add :look, :map
    end

    alter table(:tournaments) do
      add :status, :string, null: false, default: "scheduled"
      add :winner, :text
    end

    create constraint(:tournaments, :tournament_status,
             check: "status IN ('scheduled', 'finished', 'cancelled')"
           )
  end
end
