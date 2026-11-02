defmodule Core.Repo.Migrations.EconomyShopAndSteam do
  use Ecto.Migration

  def change do
    tables = [
      {"steam_cache",
       "steam_id text PRIMARY KEY, snapshot jsonb, fetched_at timestamptz, retry_at timestamptz"},
      {"shop_admin_pins",
       "user_id uuid PRIMARY KEY, email_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()"},
      {"auron_accounts",
       "user_id uuid PRIMARY KEY, balance bigint NOT NULL DEFAULT 0 CHECK(balance BETWEEN 0 AND 9000000000000), referral_code text NOT NULL UNIQUE, registered_at timestamptz NOT NULL, verified boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()"},
      {"auron_ledger",
       "id bigserial PRIMARY KEY, user_id uuid NOT NULL, delta bigint NOT NULL CHECK(delta <> 0), balance bigint NOT NULL, reason text NOT NULL, reference text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,reason,reference)"},
      {"auron_operations",
       "user_id uuid NOT NULL, key text NOT NULL, fingerprint text NOT NULL, result jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,key)"},
      {"auron_days",
       "user_id uuid NOT NULL, day date NOT NULL, tasks jsonb NOT NULL, PRIMARY KEY(user_id,day)"},
      {"auron_activity",
       "user_id uuid NOT NULL, day date NOT NULL, action text NOT NULL, source text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,day,action,source)"},
      {"auron_referrals",
       "invitee_id uuid PRIMARY KEY, inviter_id uuid NOT NULL CHECK(invitee_id <> inviter_id), qualified_at timestamptz, due_day date, paid_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()"},
      {"shop_items",
       "id text PRIMARY KEY, category text NOT NULL, rarity text NOT NULL, name text NOT NULL, price bigint NOT NULL CHECK(price > 0), enabled boolean NOT NULL DEFAULT true, definition jsonb NOT NULL, revision integer NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now()"},
      {"shop_cases",
       "id text PRIMARY KEY, name text NOT NULL, price bigint NOT NULL CHECK(price > 0), enabled boolean NOT NULL DEFAULT true, pool jsonb NOT NULL, revision integer NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now()"},
      {"shop_inventory",
       "id uuid PRIMARY KEY, user_id uuid NOT NULL, item_id text NOT NULL REFERENCES shop_items(id), source text NOT NULL, acquired_at timestamptz NOT NULL DEFAULT now()"},
      {"shop_equipment",
       "user_id uuid NOT NULL, category text NOT NULL, inventory_id uuid NOT NULL REFERENCES shop_inventory(id), PRIMARY KEY(user_id,category)"},
      {"shop_preferences",
       "user_id uuid PRIMARY KEY, pets_enabled boolean NOT NULL DEFAULT true"},
      {"shop_audit",
       "id bigserial PRIMARY KEY, actor_id uuid NOT NULL, action text NOT NULL, target text NOT NULL, before jsonb, after jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()"},
      {"steam_links",
       "user_id uuid PRIMARY KEY, steam_id text NOT NULL, shared boolean NOT NULL DEFAULT true, snapshot jsonb, fetched_at timestamptz, retry_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now()"}
    ]

    for {name, columns} <- tables,
        do: execute("CREATE TABLE #{name} (#{columns})", "DROP TABLE #{name}")

    execute "CREATE INDEX auron_ledger_history ON auron_ledger(user_id,id DESC)",
            "DROP INDEX auron_ledger_history"

    execute "CREATE INDEX auron_referrals_due ON auron_referrals(due_day) WHERE paid_at IS NULL",
            "DROP INDEX auron_referrals_due"

    execute "CREATE INDEX shop_inventory_owner ON shop_inventory(user_id,acquired_at DESC,id)",
            "DROP INDEX shop_inventory_owner"

    alter table(:tournaments) do
      add :creator_id, :binary_id
      add :auron_prize, :bigint, null: false, default: 0
      add :prize_sponsored, :boolean, null: false, default: false
      add :winner_user_id, :binary_id
    end
  end
end
