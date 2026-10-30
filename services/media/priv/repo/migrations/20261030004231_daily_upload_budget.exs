defmodule Media.Repo.Migrations.DailyUploadBudget do
  use Ecto.Migration

  def change do
    create table(:upload_reservations, primary_key: false) do
      add :id, :binary_id, primary_key: true
      add :user_id, :binary_id, null: false
      add :day, :date, null: false
      add :bytes, :bigint, null: false
      add :state, :string, null: false
      add :inserted_at, :utc_datetime_usec, null: false
    end

    create index(:upload_reservations, [:user_id, :day])
    create index(:upload_reservations, [:state, :inserted_at])
  end
end
