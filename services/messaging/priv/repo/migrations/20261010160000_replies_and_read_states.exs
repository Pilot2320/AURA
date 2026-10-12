defmodule Messaging.Repo.Migrations.RepliesAndReadStates do
  use Ecto.Migration

  def change do
    alter table(:messages) do
      add :reply_to_id, references(:messages, type: :binary_id, on_delete: :nilify_all)
    end

    create index(:messages, [:reply_to_id])

    create table(:read_states, primary_key: false) do
      add :user_id, :binary_id, null: false

      add :channel_id, references(:channels, type: :binary_id, on_delete: :delete_all),
        null: false

      add :last_read_message_id, references(:messages, type: :binary_id, on_delete: :nilify_all)

      add :last_read_at, :utc_datetime_usec, null: false
    end

    create unique_index(:read_states, [:user_id, :channel_id])
  end
end
