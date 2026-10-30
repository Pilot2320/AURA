defmodule Core.Repo.Migrations.FairReferralRetries do
  use Ecto.Migration

  def change do
    alter table(:auron_referrals) do
      add :checked_at, :utc_datetime_usec
    end

    create index(:auron_referrals, [:checked_at, :due_day], where: "paid_at IS NULL")
  end
end
