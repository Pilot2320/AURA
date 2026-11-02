defmodule Auth.Repo.Migrations.BindEmailChallengesToSecurityVersion do
  use Ecto.Migration

  def up do
    alter table(:users) do
      add :security_version, :bigint, default: 0, null: false
    end

    alter table(:email_challenges) do
      add :security_version, :bigint
    end

    execute "UPDATE email_challenges SET consumed_at=now() WHERE user_id IS NOT NULL AND consumed_at IS NULL"
    create index(:email_challenges, [:user_id], where: "consumed_at IS NULL")
  end

  def down do
    drop index(:email_challenges, [:user_id], where: "consumed_at IS NULL")
    alter table(:email_challenges), do: remove(:security_version)
    alter table(:users), do: remove(:security_version)
  end
end
