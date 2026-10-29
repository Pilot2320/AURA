defmodule Auth.Repo.Migrations.UserBans do
  use Ecto.Migration

  # #41: бан игрока. banned_at — есть бан; banned_until nil — навсегда
  def change do
    alter table(:users) do
      add :banned_at, :utc_datetime_usec
      add :banned_until, :utc_datetime_usec
      add :ban_reason, :string, size: 500
    end
  end
end
