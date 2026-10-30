defmodule Messaging.Repo.Migrations.PlacesAndStreamChats do
  use Ecto.Migration

  def change do
    alter table(:channels) do
      add :stream_host_id, :binary_id
    end

    create table(:places, primary_key: false) do
      add :id, :binary_id, primary_key: true
      add :chat_id, references(:channels, type: :binary_id, on_delete: :delete_all), null: false
      add :created_by, :binary_id, null: false
      add :title, :text, null: false
      add :address, :text
      add :category, :string, null: false
      add :link, :text
      add :note, :text
      add :photos, {:array, :map}, default: [], null: false
      add :status, :string, null: false
      add :rating, :integer
      add :planned_at, :utc_datetime_usec
      timestamps(type: :utc_datetime_usec)
    end

    create index(:places, [:chat_id, :inserted_at])
    create index(:places, [:planned_at], where: "status = 'planned'")
    create constraint(:places, :place_rating, check: "rating BETWEEN 1 AND 5")

    create table(:place_reminders, primary_key: false) do
      add :place_id, references(:places, type: :binary_id, on_delete: :delete_all), null: false
      add :planned_at, :utc_datetime_usec, null: false
      add :minutes, :integer, null: false
    end

    create unique_index(:place_reminders, [:place_id, :planned_at, :minutes])
  end
end
