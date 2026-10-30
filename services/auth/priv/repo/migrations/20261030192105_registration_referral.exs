defmodule Auth.Repo.Migrations.RegistrationReferral do
  use Ecto.Migration

  def change do
    alter table(:email_challenges) do
      add :referral_code, :string
    end

    alter table(:users) do
      add :referral_code, :string
    end
  end
end
