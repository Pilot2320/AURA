defmodule Auth.Repo.Migrations.EmailCodes do
  use Ecto.Migration

  def change do
    alter table(:users) do
      add :email_verified_at, :utc_datetime_usec
      add :login_two_factor, :boolean, null: false, default: false
    end

    create table(:email_challenges, primary_key: false) do
      add :id, :binary_id, primary_key: true
      add :purpose, :string, null: false
      add :email, :citext, null: false
      add :code_hash, :text, null: false
      add :nickname, :citext
      add :password_hash, :text
      add :user_id, references(:users, type: :binary_id, on_delete: :delete_all)
      add :expires_at, :utc_datetime_usec, null: false
      add :attempts, :integer, null: false, default: 0
      add :consumed_at, :utc_datetime_usec
      timestamps(type: :utc_datetime_usec, updated_at: false)
    end

    create index(:email_challenges, [:email, :purpose])
  end
end
