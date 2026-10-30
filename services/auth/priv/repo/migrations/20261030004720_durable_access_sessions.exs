defmodule Auth.Repo.Migrations.DurableAccessSessions do
  use Ecto.Migration

  def change do
    alter table(:refresh_tokens) do
      add :session_id, :binary_id
    end

    execute "UPDATE refresh_tokens SET session_id = gen_random_uuid()", "SELECT 1"

    alter table(:refresh_tokens) do
      modify :session_id, :binary_id, null: false, from: {:binary_id, null: true}
    end

    create index(:refresh_tokens, [:session_id, :user_id], where: "revoked_at IS NULL")
  end
end
