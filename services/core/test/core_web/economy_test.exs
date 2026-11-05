defmodule CoreWeb.EconomyTest do
  use CoreWeb.ConnCase, async: false
  import Core.EconomyDB
  alias Core.{Economy, Shop, Repo}

  setup do
    user = fixture("owner", 3000)
    other = fixture("peer", 0)
    {:ok, _} = Shop.bootstrap()
    keys = [:team_json, :shop_admin_ids_json, :auth_url, :steam_api_key, :steam_api_url]
    old = Enum.map(keys, &{&1, Application.get_env(:core, &1)})
    on_exit(fn -> for {k, v} <- old, do: Application.put_env(:core, k, v) end)
    %{user: user, other: other}
  end

  defp fixture(name, balance, extra \\ %{}) do
    user = Ecto.UUID.generate()

    :ok =
      Core.Accounts.upsert_registered(%{
        "userId" => user,
        "nickname" => name <> String.slice(user, 0, 8),
        "email" => user <> "@example.test"
      })

    {:ok, _} =
      transaction(fn ->
        Economy.register!(
          user,
          Map.merge(%{"registeredAt" => "2026-01-01T00:00:00Z", "verified" => true}, extra)
        )

        if balance > 0, do: Economy.change!(user, balance, "fixture", "seed")
      end)

    user
  end

  defp balance(user),
    do: one("SELECT balance FROM auron_accounts WHERE user_id=$1", [uuid(user)])["balance"]

  defp key, do: Ecto.UUID.generate()
  defp request(user), do: authed(build_conn(), user)

  defp upstream do
    owner = self()
    agent = start_supervised!({Agent, fn -> %{owner: owner} end})
    server = start_supervised!({Bandit, plug: {Core.EconomyUpstream, agent: agent}, port: 0})
    {:ok, {_, port}} = ThousandIsland.listener_info(server)
    Application.put_env(:core, :auth_url, "http://127.0.0.1:#{port}")
    {agent, "http://127.0.0.1:#{port}/"}
  end

  test "daily login once per Moscow date; five stable rotating tasks", %{user: user} do
    now = ~U[2026-10-30 20:59:59Z]
    assert {:ok, _} = Economy.activity(user, "login", "a", now)
    assert {:ok, _} = Economy.activity(user, "login", "b", now)
    assert balance(user) == 3100
    assert {:ok, _} = Economy.activity(user, "login", "c", DateTime.add(now, 1))
    assert balance(user) == 3200
    assert length(Core.DailyTasks.for_day(Economy.day(now))) == 5
    assert Core.DailyTasks.for_day(~D[2026-10-30]) != Core.DailyTasks.for_day(~D[2026-10-31])
  end

  test "auth login events and profile fallback pay the same daily reward only once", %{user: user} do
    event = %{"userId" => user, "at" => DateTime.to_iso8601(DateTime.utc_now())}
    assert :ok = Core.Projections.apply("economy.login", event)
    assert :ok = Core.Projections.apply("economy.login", event)
    assert {:ok, _} = Economy.wallet(user)
    assert balance(user) == 3100
  end

  test "deletion freeze prevents spending and receiving until a failed deletion is reopened", %{
    user: user,
    other: other
  } do
    assert {:ok, _} = Economy.gift(user, other, 10, key())
    assert {:ok, :ok} = Economy.close_account(user)
    assert {:error, :account_closed} = Economy.gift(user, other, 1, key())
    assert {:error, :account_closed} = Economy.gift(other, user, 1, key())
    assert balance(user) == 2990 and balance(other) == 10
    assert {:ok, :ok} = Economy.reopen_account(user)
    assert {:ok, _} = Economy.gift(user, other, 1, key())
  end

  test "old-day claim retries replay a stored result; fresh old-day claims fail", %{user: user} do
    yesterday = Date.to_iso8601(Date.add(Economy.day(), -1))
    op = key()
    saved = %{"balance" => 123, "taskId" => "old", "day" => yesterday}

    assert {:ok, ^saved} =
             Economy.operation(user, op, {"task", yesterday, "old"}, fn -> saved end)

    assert {:ok, ^saved} = Economy.claim(user, "old", op, yesterday)
    before = balance(user)
    assert {:error, :task_day_expired} = Economy.claim(user, "old", key(), yesterday)
    assert balance(user) == before
  end

  test "API rate limit rejects write floods before a transfer", %{user: user, other: other} do
    for _ <- 1..60, do: Core.EconomyRateLimit.allow?(user, :write)

    conn =
      request(user)
      |> put_req_header("idempotency-key", key())
      |> post("/economy/gifts", %{recipientId: other, amount: 1})

    assert json_response(conn, 429)["error"]["code"] == "rate_limited"
    assert get_resp_header(conn, "retry-after") == ["60"]
    assert balance(user) == 3000 and balance(other) == 0
  end

  test "Steam outage never presents stale current game or an indefinitely old snapshot", %{
    user: user
  } do
    {agent, base} = upstream()
    Application.put_env(:core, :steam_api_key, "test-only")
    Application.put_env(:core, :steam_api_url, base)
    {:ok, _} = Core.Steam.link(user, "76561198000000000", true)
    assert {:ok, _} = Core.Steam.show(user, user)
    Agent.update(agent, &Map.put(&1, :fail, true))
    query("UPDATE steam_cache SET fetched_at=now()-interval '2 minutes',retry_at=NULL")
    assert {:ok, %{"stale" => true, "currentGame" => nil}} = Core.Steam.show(user, user)
    query("UPDATE steam_cache SET fetched_at=now()-interval '16 minutes',retry_at=NULL")
    assert {:error, :steam_unavailable} = Core.Steam.show(user, user)
  end

  test "gift is atomic, cannot overdraft and a key cannot change meaning", %{
    user: user,
    other: other
  } do
    op = key()
    assert {:ok, result} = Economy.gift(user, other, 2000, op)
    assert {:ok, ^result} = Economy.gift(user, other, 2000, op)
    assert balance(user) == 1000 and balance(other) == 2000
    assert {:error, :idempotency_conflict} = Economy.gift(user, other, 1, op)
    assert {:error, :insufficient_aurons} = Economy.gift(user, other, 1001, key())
    assert balance(other) == 2000
    assert {:error, :invalid_economy_request} = Economy.gift(user, user, 1, key())
    assert {:error, :invalid_economy_request} = Economy.gift(user, other, -1, key())
    assert {:error, :idempotency_required} = Economy.gift(user, other, 1, nil)
    assert length(Economy.history(other, nil)) == 1
  end

  test "case draw, debit and inventory are one operation; no client-picked reward", %{
    user: user,
    other: other
  } do
    op = key()
    assert {:ok, result} = Shop.open(user, "pets", op, 1)
    assert {:ok, ^result} = Shop.open(user, "pets", op, 1)
    assert result["item"]["category"] == "pet"
    assert balance(user) == 2950 and length(Shop.inventory(user)) == 1
    assert {:error, :catalog_changed} = Shop.open(user, "pets", key(), 0)
    assert balance(user) == 2950
    assert {:error, :forbidden} = Shop.equip(other, "pet", result["inventoryId"], key())
    assert {:error, :forbidden} = Shop.equip(user, "theme", result["inventoryId"], key())
    assert {:ok, _} = Shop.equip(user, "pet", result["inventoryId"], key())
    assert length(Shop.equipped(user)) == 1
    assert {:ok, %{"petsEnabled" => false}} = Shop.settings(user, false, key())
    assert {:ok, _} = Shop.equip(user, "pet", nil, key())
    assert Shop.equipped(user) == []
  end

  test "three cases have exact rarity odds and the released artwork pools" do
    catalog = Shop.catalog()
    items = Map.new(catalog["items"], &{&1["id"], &1})
    assert length(Enum.filter(catalog["items"], &(&1["category"] == "pet"))) == 640

    assert Enum.any?(
             catalog["items"],
             &(&1["category"] == "avatar_frame" and
                 is_binary(get_in(&1, ["definition", "assets", "art"])))
           )

    for box <- catalog["cases"] do
      total = box["odds"]["denominator"]
      grouped = Enum.group_by(box["pool"], &items[&1["item_id"]]["rarity"])

      expected =
        case box["id"] do
          "pets" -> %{"blue" => 6500, "pink" => 2500, "gold" => 1000}
          "premium" -> %{"gold" => 7000, "red" => 3000}
          "basic" -> %{"blue" => 4000, "pink" => 3000, "gold" => 2000, "red" => 1000}
        end

      for {rarity, percentage} <- expected do
        weight = Enum.sum(Enum.map(grouped[rarity], & &1["weight"]))
        assert weight * 10000 == percentage * total
      end

      pet_weight =
        Enum.filter(box["pool"], &(items[&1["item_id"]]["category"] == "pet"))
        |> Enum.map(& &1["weight"])
        |> Enum.sum()

      assert pet_weight * 100 ==
               total *
                 case(box["id"],
                   do: (
                     "basic" -> 0
                     "premium" -> 100
                     "pets" -> 100
                   )
                 )
    end
  end

  test "invalid/disabled reward rolls back the entire case without changing odds", %{user: user} do
    query(
      "UPDATE shop_items SET enabled=false WHERE id=(SELECT pool->0->>'item_id' FROM shop_cases WHERE id='basic')"
    )

    assert {:error, :invalid_case_pool} = Shop.open(user, "basic", key(), 1)
    assert balance(user) == 3000 and Shop.inventory(user) == []
  end

  test "direct purchases reject duplicates while replaying the original operation", %{user: user} do
    id = "theme-aura-graphite-still"
    op = key()
    assert {:ok, result} = Shop.purchase(user, id, op, 1)
    assert {:ok, ^result} = Shop.purchase(user, id, op, 1)
    assert {:error, :already_owned} = Shop.purchase(user, id, key(), 1)
    assert balance(user) == 2960 and length(Shop.inventory(user)) == 1
    assert {:error, :catalog_changed} = Shop.purchase(user, id, key(), 2)
  end

  test "administrator cannot save zero weights, active-case disable or executable assets", %{
    user: user
  } do
    upstream()
    Application.put_env(:core, :team_json, Jason.encode!(%{user => ["lead"]}))
    Application.put_env(:core, :shop_admin_ids_json, Jason.encode!([user]))

    params = %{
      "name" => "Invalid",
      "price" => 10,
      "expected_revision" => 0,
      "pool" => [%{"item_id" => "theme-aura-graphite-still", "weight" => 0}]
    }

    assert {:error, :invalid_case_pool} = Shop.save(user, "case", "bad-case", params, key())

    assert {:error, :item_in_active_case} =
             Shop.save(
               user,
               "item",
               "theme-aura-graphite-still",
               %{"expected_revision" => 1, "enabled" => false},
               key()
             )

    params = %{
      "expected_revision" => 0,
      "name" => "Evil",
      "price" => 1,
      "category" => "theme",
      "rarity" => "blue",
      "definition" => %{"renderer_key" => "evil", "assets" => %{"image" => "javascript:alert(1)"}}
    }

    assert {:error, :invalid_asset} = Shop.save(user, "item", "evil", params, key())

    assert {:ok, %{"revision" => 1}} =
             Shop.save(
               user,
               "case",
               "custom",
               %{
                 "name" => "Custom",
                 "price" => 50,
                 "expected_revision" => 0,
                 "pool" => [%{"itemId" => "theme-aura-graphite-still", "weight" => 1}]
               }
               |> AuraCommon.Params.snake(),
               key()
             )
  end

  test "only an explicitly designated DEV can sponsor a tournament without debiting", %{
    user: user,
    other: other
  } do
    upstream()

    {:ok, guild} =
      Core.Guilds.create(user, %{"name" => "Sponsored clan", "short" => "SC", "kind" => "clan"})

    :ok = Core.Guilds.join(guild.guild.id, other)

    attrs = %{
      "title" => "Sponsored cup",
      "starts_at" => DateTime.to_iso8601(DateTime.add(DateTime.utc_now(), 3600)),
      "teams_max" => 4,
      "prize" => "100",
      "auron_prize" => 100,
      "prize_sponsored" => true
    }

    assert {:error, :forbidden} = Core.Tournaments.create(guild.guild.id, user, attrs, key())
    Application.put_env(:core, :team_json, Jason.encode!(%{user => ["backend"]}))
    Application.put_env(:core, :shop_admin_ids_json, Jason.encode!([user]))
    assert {:ok, tournament} = Core.Tournaments.create(guild.guild.id, user, attrs, key())
    assert balance(user) == 3000
    {:ok, _} = Core.Tournaments.join(tournament["id"], other)

    Repo.get!(Core.Tournaments.Tournament, tournament["id"])
    |> Ecto.Changeset.change(starts_at: DateTime.add(DateTime.utc_now(), -1))
    |> Repo.update!()

    assert {:ok, _} =
             Core.Tournaments.finish(tournament["id"], user, %{"winner_user_id" => other})

    assert balance(user) == 3000 and balance(other) == 100

    assert one(
             "SELECT count(*)::integer AS n FROM shop_audit WHERE action='tournament_sponsored'"
           )["n"] == 1
  end

  test "paid nickname cannot be bypassed through legacy profile PATCH and invalid names refund",
       %{user: user} do
    assert json_response(patch(request(user), "/users/me", %{nickname: "free_rename"}), 409)[
             "error"
           ]["code"] == "nickname_purchase_required"

    assert json_response(patch(request(user), "/users/me", %{nickname: 12345}), 409)["error"][
             "code"
           ] == "nickname_purchase_required"

    assert {:error, %Ecto.Changeset{}} = Core.PaidNickname.rename(user, "x", key())
    assert balance(user) == 3000
    op = key()
    assert {:ok, result} = Core.PaidNickname.rename(user, "paid_rename", op)
    assert {:ok, ^result} = Core.PaidNickname.rename(user, "paid_rename", op)
    assert balance(user) == 2650
    assert Repo.get!(Core.Accounts.Profile, user).nickname == "paid_rename"
  end

  test "server task progress deduplicates sources and pays once even with a different key", %{
    user: user
  } do
    {:ok, _} = Economy.wallet(user)
    task = hd(Economy.tasks(user))
    assert {:error, :task_incomplete} = Economy.claim(user, task["id"], key())

    for n <- 1..task["target"] do
      Economy.activity(user, task["action"], "event#{n}")
      Economy.activity(user, task["action"], "event#{n}")
    end

    before = balance(user)
    assert {:ok, _} = Economy.claim(user, task["id"], key())
    assert {:ok, _} = Economy.claim(user, task["id"], key())
    assert balance(user) == before + task["reward"]
    assert response(post(request(user), "/economy/activity", %{action: "message"}), 404)
  end

  test "shop rights require configured UUID, DEV role and unchanged verified email", %{
    user: user,
    other: other
  } do
    {agent, _} = upstream()

    Application.put_env(
      :core,
      :team_json,
      Jason.encode!(%{user => ["backend"], other => ["lead"]})
    )

    Application.put_env(:core, :shop_admin_ids_json, Jason.encode!([user]))
    assert Core.ShopPermissions.allowed?(user)
    refute Core.ShopPermissions.allowed?(other)

    params = %{
      "expected_revision" => 0,
      "name" => "Special kitten",
      "category" => "pet",
      "rarity" => "gold",
      "price" => 500,
      "definition" => %{
        "renderer_key" => "special-kitten",
        "species" => "kitten",
        "sound_key" => "purr",
        "assets" => %{}
      }
    }

    assert {:ok, item} = Shop.save(user, "item", "special-kitten", params, key())
    assert item["revision"] == 1
    assert {:error, :catalog_changed} = Shop.save(user, "item", "special-kitten", params, key())
    assert {:ok, audit} = Shop.audit(user, nil)
    assert length(audit) == 1
    Agent.update(agent, &Map.put(&1, :email, "changed@example.test"))
    refute Core.ShopPermissions.allowed?(user)
    assert {:error, :forbidden} = Shop.save(user, "item", "evil", params, key())
  end

  test "Steam public stats are cached, private link is hidden, no ownership badge", %{
    user: user,
    other: other
  } do
    {agent, base} = upstream()
    Application.put_env(:core, :steam_api_key, "test-only")
    Application.put_env(:core, :steam_api_url, base)

    assert {:ok, _} =
             Core.Steam.link(user, "https://steamcommunity.com/profiles/76561198000000000/", true)

    assert {:ok, data} = Core.Steam.show(user, other)
    assert data["totalPlaytimeMinutes"] == 300
    assert data["currentGame"]["name"] == "Counter-Strike"
    assert data["ownershipVerified"] == false
    assert {:ok, ^data} = Core.Steam.show(user, other)
    assert_receive :steam_summary
    refute_receive :steam_summary
    assert {:error, :invalid_steam_id} = Core.Steam.link(user, "http://127.0.0.1/private", true)
    assert {:ok, _} = Core.Steam.link(user, "76561198000000000", false)
    assert {:error, :not_found} = Core.Steam.show(user, other)
    query("UPDATE steam_cache SET fetched_at=now()-interval '2 minutes',retry_at=NULL")
    Agent.update(agent, &Map.put(&1, :private, true))
    assert {:ok, data} = Core.Steam.show(user, user)

    assert data["visibility"] == "private" and data["games"] == [] and
             not data["gameDetailsAvailable"]
  end

  test "verified referral after 24 hours is paid on the following Moscow day exactly once", %{
    user: user
  } do
    upstream()
    {:ok, %{"code" => code}} = Economy.referrals(user)
    now = DateTime.utc_now()

    invitee =
      fixture("ref", 0, %{
        "registeredAt" => DateTime.to_iso8601(DateTime.add(now, -3 * 86400)),
        "referralCode" => code
      })

    Economy.activity(invitee, "login", "return", DateTime.add(now, -2 * 86400))
    before = balance(user)
    assert :ok = Economy.settle_referrals(DateTime.add(now, -3 * 86400))
    assert balance(user) == before
    assert :ok = Economy.settle_referrals(now)
    assert :ok = Economy.settle_referrals(now)
    assert balance(user) == before + 150
  end

  test "normal prize is escrowed, cancellation/guild deletion refunds, winner is entered and paid once",
       %{user: user, other: other} do
    {:ok, guild} =
      Core.Guilds.create(user, %{"name" => "Economy clan", "short" => "EC", "kind" => "clan"})

    guild_id = guild.guild.id
    :ok = Core.Guilds.join(guild_id, other)

    attrs = %{
      "title" => "Auron cup",
      "starts_at" => DateTime.to_iso8601(DateTime.add(DateTime.utc_now(), 3600)),
      "teams_max" => 4,
      "prize" => "100 Aurons",
      "auron_prize" => 100
    }

    assert {:ok, first} = Core.Tournaments.create(guild_id, user, attrs, key())
    assert balance(user) == 2900
    assert {:ok, _} = Core.Tournaments.cancel(first["id"], user)
    assert balance(user) == 3000
    assert {:ok, second} = Core.Tournaments.create(guild_id, user, attrs, key())
    assert {:ok, _} = Core.Tournaments.join(second["id"], other)

    Repo.get!(Core.Tournaments.Tournament, second["id"])
    |> Ecto.Changeset.change(starts_at: DateTime.add(DateTime.utc_now(), -5))
    |> Repo.update!()

    assert {:error, :winner_not_entered} =
             Core.Tournaments.finish(second["id"], user, %{"winner_user_id" => user})

    assert {:ok, _} =
             Core.Tournaments.finish(second["id"], user, %{
               "winner_user_id" => other,
               "winner" => "Peer"
             })

    assert {:error, :conflict} =
             Core.Tournaments.finish(second["id"], user, %{"winner_user_id" => other})

    assert balance(user) == 2900 and balance(other) == 100
    assert {:ok, _} = Core.Tournaments.create(guild_id, user, attrs, key())
    assert {:error, :active_tournament_prize} = Core.TournamentPrizes.deletable?(user)
    assert :ok = Core.Guilds.delete(guild_id, user)
    assert balance(user) == 2900
  end

  test "Steam saved link is private, independent of Valve and reflects updates and removal", %{
    user: user,
    other: other
  } do
    Application.put_env(:core, :steam_api_key, "")
    assert json_response(get(request(user), "/users/me/steam/link"), 404)

    for shared <- [false, true, false] do
      assert {:ok, _} = Core.Steam.link(user, "76561198000000000", shared)
      data = json_response(get(request(user), "/users/me/steam/link"), 200)

      assert data == %{
               "steamId" => "76561198000000000",
               "shared" => shared,
               "ownershipVerified" => false
             }

      assert {:error, reason} = Core.Steam.show(user, user)
      assert reason in [:steam_not_configured, :unavailable]
      assert json_response(get(request(other), "/users/me/steam/link"), 404)
    end

    assert json_response(get(build_conn(), "/users/me/steam/link"), 401)
    {:ok, _} = Core.Steam.unlink(user)
    assert json_response(get(request(user), "/users/me/steam/link"), 404)
  end

  test "duplicate draw refunds half once and retains the owned inventory ID", %{user: user} do
    query(
      "INSERT INTO shop_cases(id,name,price,pool) VALUES('duplicate-test','Duplicate',50,$1)",
      [[%{"item_id" => "theme-aura-graphite-still", "weight" => 1}]]
    )

    {:ok, first} = Shop.open(user, "duplicate-test", key(), 1)
    op = key()
    assert {:ok, second} = Shop.open(user, "duplicate-test", op, 1)
    assert {:ok, ^second} = Shop.open(user, "duplicate-test", op, 1)
    assert second["duplicate"] and second["refund"] == 25
    assert second["inventoryId"] == first["inventoryId"]
    assert balance(user) == 2925 and length(Shop.inventory(user)) == 1

    assert one(
             "SELECT count(*)::integer AS n FROM auron_ledger WHERE user_id=$1 AND reason='case_duplicate_refund'",
             [uuid(user)]
           )["n"] == 1
  end

  test "avatar is independent from frame and accepts only canonical renderer keys", %{
    user: user,
    other: other
  } do
    upstream()
    Application.put_env(:core, :team_json, Jason.encode!(%{user => ["lead"]}))
    Application.put_env(:core, :shop_admin_ids_json, Jason.encode!([user]))
    renderer = hd(Core.ShopCatalog.avatar_renderers())

    attrs = %{
      "expected_revision" => 0,
      "name" => "Avatar",
      "price" => 50,
      "category" => "avatar",
      "rarity" => renderer["rarity"],
      "definition" => Map.take(renderer, ["renderer_key", "assets"])
    }

    assert {:error, :forbidden} = Shop.save(other, "item", "avatar-test", attrs, key())

    assert {:error, :invalid_asset} =
             Shop.save(
               user,
               "item",
               "avatar-test",
               put_in(attrs, ["definition", "renderer_key"], "evil"),
               key()
             )

    assert {:ok, _} = Shop.save(user, "item", "avatar-test", attrs, key())
    op = key()
    assert {:ok, avatar} = Shop.purchase(user, "avatar-test", op, 1)
    assert {:ok, ^avatar} = Shop.purchase(user, "avatar-test", op, 1)
    assert {:ok, frame} = Shop.purchase(user, "aura-frame-default-mythic", key(), 1)
    assert {:ok, _} = Shop.equip(user, "avatar", avatar["inventoryId"], key())
    assert {:ok, _} = Shop.equip(user, "avatar_frame", frame["inventoryId"], key())

    assert length(
             json_response(get(request(other), "/users/#{user}/appearance"), 200)["equipped"]
           ) == 2

    assert {:error, :forbidden} = Shop.equip(other, "avatar", avatar["inventoryId"], key())
    assert {:ok, _} = Core.Accounts.update_me(user, %{"avatar_file_id" => Ecto.UUID.generate()})
    assert length(Shop.equipped(user)) == 2
    assert {:ok, _} = Shop.equip(user, "avatar", nil, key())
    assert [%{"category" => "avatar_frame"}] = Shop.equipped(user)
    assert length(Shop.inventory(user)) == 2
  end

  defp pet_project do
    grid = List.duplicate(List.duplicate(nil, 32), 36)
    grid = List.replace_at(grid, 0, List.replace_at(hd(grid), 0, "#FF0000"))

    %{
      "format" => "aura-pet-pixel-v1",
      "fps" => 6,
      "metadata" => %{
        "name" => "Drawn pet",
        "description" => "two states",
        "rarity" => "blue",
        "price" => 50
      },
      "animations" => Map.new(~w(idle walk voice sleep), &{&1, [%{"id" => &1, "grid" => grid}]})
    }
  end

  test "pet drafts publish atomically with immutable pixels, replay and stable inventory", %{
    user: user,
    other: other
  } do
    upstream()
    Application.put_env(:core, :team_json, Jason.encode!(%{user => ["lead"]}))
    Application.put_env(:core, :shop_admin_ids_json, Jason.encode!([user]))
    project = pet_project()
    attrs = %{"expected_revision" => 0, "project" => project}
    assert {:error, :forbidden} = Core.PetProjects.save(other, "drawn-pet", attrs, key())

    assert {:error, :invalid_pet_project} =
             Core.PetProjects.save(
               user,
               "drawn-pet",
               Map.put(attrs, "project", Map.put(project, "fps", 13)),
               key()
             )

    op = key()
    assert {:ok, draft} = Core.PetProjects.save(user, "drawn-pet", attrs, op)
    assert {:ok, ^draft} = Core.PetProjects.save(user, "drawn-pet", attrs, op)
    assert {:error, :forbidden} = Core.PetProjects.read(other, "drawn-pet")
    op = key()
    publish = %{"expected_project_revision" => 1, "expected_revision" => 0}
    assert {:ok, result} = Core.PetProjects.publish(user, "drawn-pet", publish, op)
    assert {:ok, ^result} = Core.PetProjects.publish(user, "drawn-pet", publish, op)

    assert {:error, :catalog_changed} =
             Core.PetProjects.publish(user, "drawn-pet", publish, key())

    assert {:ok, ^project} = Core.PetProjects.resource(result["publicationId"], "project")

    assert {:ok, <<137, 80, 78, 71, 13, 10, 26, 10, _::binary>>} =
             Core.PetProjects.resource(result["publicationId"], "portrait")

    {:ok, bought} = Shop.purchase(user, "drawn-pet", key(), 1)
    assert {:ok, _} = Shop.equip(user, "pet", bought["inventoryId"], key())

    changed =
      put_in(project, ["animations", "walk"], [
        %{"id" => "different", "grid" => List.duplicate(List.duplicate("#00FF00", 32), 36)}
      ])

    assert {:ok, _} =
             Core.PetProjects.save(
               user,
               "drawn-pet",
               %{"expected_revision" => 1, "project" => changed},
               key()
             )

    assert {:ok, second} =
             Core.PetProjects.publish(
               user,
               "drawn-pet",
               %{"expected_project_revision" => 2, "expected_revision" => 1},
               key()
             )

    assert result["publicationId"] != second["publicationId"]
    assert {:ok, ^project} = Core.PetProjects.resource(result["publicationId"], "project")
    assert {:ok, ^changed} = Core.PetProjects.resource(second["publicationId"], "project")
    assert [%{"inventoryId" => inventory_id, "definition" => definition}] = Shop.equipped(user)
    assert inventory_id == bought["inventoryId"]
    assert definition["assets"] == second["item"]["definition"]["assets"]

    assert json_response(
             get(build_conn(), "/shop/pet-resources/#{second["publicationId"]}/project"),
             200
           ) == changed

    assert one("SELECT count(*)::integer AS n FROM shop_pet_publications")["n"] == 2
  end

  test "media failure is 503 and leaves profile unchanged", %{user: user} do
    {_, base} = upstream()
    old = Application.get_env(:core, :media_url)
    on_exit(fn -> Application.put_env(:core, :media_url, old) end)
    Application.put_env(:core, :media_url, base)
    conn = patch(request(user), "/users/me", %{avatarFileId: Ecto.UUID.generate()})
    assert json_response(conn, 503)["error"]["code"] == "service_unavailable"
    assert Repo.get!(Core.Accounts.Profile, user).avatar_file_id == nil
  end

  test "invalid pet JSON is rejected completely and cannot publish partial catalog state", %{
    user: user
  } do
    upstream()
    Application.put_env(:core, :team_json, Jason.encode!(%{user => ["lead"]}))
    Application.put_env(:core, :shop_admin_ids_json, Jason.encode!([user]))
    project = pet_project()

    invalid = [
      Map.put(project, "script", "alert(1)"),
      put_in(project, ["metadata", "price"], 0),
      put_in(project, ["metadata", "rarity"], "mythic"),
      put_in(project, ["animations", "idle"], []),
      put_in(
        project,
        ["animations", "idle"],
        List.duplicate(hd(project["animations"]["idle"]), 25)
      ),
      put_in(project, ["animations", "idle"], [
        %{"id" => "bad", "grid" => List.duplicate(List.duplicate("<svg onload=evil>", 32), 36)}
      ]),
      put_in(project, ["animations", "voice"], [%{"id" => "short", "grid" => [[nil]]}])
    ]

    for value <- invalid do
      assert {:error, :invalid_pet_project} =
               Core.PetProjects.save(
                 user,
                 "bad-draft",
                 %{"project" => value, "expected_revision" => 0},
                 key()
               )
    end

    assert one("SELECT count(*)::integer AS n FROM shop_pet_projects")["n"] == 0

    assert {:ok, _} =
             Core.PetProjects.save(
               user,
               "safe-draft",
               %{"project" => project, "expected_revision" => 0},
               key()
             )

    assert {:error, :catalog_changed} =
             Core.PetProjects.publish(
               user,
               "safe-draft",
               %{"expected_project_revision" => 1, "expected_revision" => 9},
               key()
             )

    assert one("SELECT id FROM shop_items WHERE id='safe-draft'") == nil
    assert one("SELECT count(*)::integer AS n FROM shop_pet_publications")["n"] == 0
  end

  test "banned account cannot read Steam settings; published pet images need no bearer header", %{
    user: user
  } do
    assert {:ok, _} = Core.Steam.link(user, "76561198000000000", false)
    AuraCommon.Banned.put(user, nil)
    on_exit(fn -> AuraCommon.Banned.delete(user) end)
    assert json_response(get(request(user), "/users/me/steam/link"), 401)

    assert json_response(
             get(build_conn(), "/shop/pet-resources/#{Ecto.UUID.generate()}/project"),
             404
           )

    assert json_response(get(build_conn(), "/shop/admin/pet-projects/private"), 401)
  end

  test "all released artwork is published and every collection pet is reachable" do
    catalog = Shop.catalog()
    by_category = Enum.frequencies_by(catalog["items"], & &1["category"])

    assert by_category == %{
             "pet" => 640,
             "theme" => 25,
             "avatar" => 72,
             "avatar_frame" => 72
           }

    stock = Map.new(catalog["items"], &{&1["id"], &1})
    cases = Map.new(catalog["cases"], &{&1["id"], &1})
    assert length(cases["pets"]["pool"]) == 480
    assert length(cases["premium"]["pool"]) == 320
    assert length(cases["basic"]["pool"]) == 169

    reached =
      (cases["pets"]["pool"] ++ cases["premium"]["pool"])
      |> Enum.map(& &1["item_id"])
      |> MapSet.new()

    pets =
      catalog["items"]
      |> Enum.filter(&(&1["category"] == "pet"))
      |> Enum.map(& &1["id"])
      |> MapSet.new()

    assert reached == pets

    for id <- pets do
      assert stock[id]["definition"]["renderer_key"] == "pet-collection-v1"
      assert stock[id]["definition"]["assets"]["art"] =~ "/render.json"
    end

    assert Enum.sort(
             Enum.uniq(Enum.map(cases["basic"]["pool"], &stock[&1["item_id"]]["category"]))
           ) ==
             ~w(avatar avatar_frame theme)
  end

  test "cleanup retires unsupported rewards, repairs custom cases and preserves paid inventory",
       %{user: user} do
    query(
      "INSERT INTO shop_items(id,category,rarity,name,price,definition) VALUES('theme-classic-blue','theme','blue','Old placeholder',40,$1)",
      [%{"renderer_key" => "theme-classic-blue"}]
    )

    query(
      "INSERT INTO shop_items(id,category,rarity,name,price,definition) VALUES('missing-art','pet','blue','Unimplemented',40,$1)",
      [%{"renderer_key" => "not-developed", "species" => "kitten"}]
    )

    {:ok, old} = Shop.purchase(user, "theme-classic-blue", key(), 1)
    {:ok, _} = Shop.equip(user, "theme", old["inventoryId"], key())

    for {id, pool} <- [
          {"dead-case", [%{"item_id" => "missing-art", "weight" => 1}]},
          {"mixed-case",
           [
             %{"item_id" => "missing-art", "weight" => 1},
             %{"item_id" => "theme-aura-graphite-still", "weight" => 3}
           ]}
        ] do
      query("INSERT INTO shop_cases(id,name,price,pool) VALUES($1,'Custom',50,$2)", [id, pool])
    end

    query(
      "UPDATE shop_items SET price=99,name='Admin price' WHERE id='theme-aura-graphite-still'"
    )

    assert {:ok, :ok} = transaction(&Core.ReleaseCatalog.install!/0)
    assert one("SELECT enabled FROM shop_items WHERE id='theme-classic-blue'")["enabled"] == false
    assert one("SELECT enabled FROM shop_items WHERE id='missing-art'")["enabled"] == false
    assert one("SELECT enabled FROM shop_cases WHERE id='dead-case'")["enabled"] == false

    assert one("SELECT pool FROM shop_cases WHERE id='mixed-case'")["pool"] == [
             %{"item_id" => "theme-aura-graphite-still", "weight" => 3}
           ]

    assert balance(user) == 2960
    assert [%{"inventoryId" => inventory_id}] = Shop.inventory(user)
    assert inventory_id == old["inventoryId"]
    assert [%{"inventoryId" => ^inventory_id}] = Shop.equipped(user)
    assert {:error, :not_found} = Shop.purchase(user, "theme-classic-blue", key(), 1)
    assert one("SELECT price FROM shop_items WHERE id='theme-aura-graphite-still'")["price"] == 99
    snapshot = rows("SELECT id,revision,pool FROM shop_cases ORDER BY id")
    assert {:ok, :ok} = transaction(&Core.ReleaseCatalog.install!/0)
    assert snapshot == rows("SELECT id,revision,pool FROM shop_cases ORDER BY id")
  end

  test "collection reward and duplicate refund use real stable artwork", %{user: user} do
    item = Enum.find(Core.ReleaseCatalog.items(), &(&1["category"] == "pet"))

    query(
      "INSERT INTO shop_cases(id,name,price,pool) VALUES('collection-draw','Collection',50,$1)",
      [[%{"item_id" => item["id"], "weight" => 1}]]
    )

    {:ok, first} = Shop.open(user, "collection-draw", key(), 1)
    op = key()
    assert {:ok, duplicate} = Shop.open(user, "collection-draw", op, 1)
    assert {:ok, ^duplicate} = Shop.open(user, "collection-draw", op, 1)
    assert first["item"]["definition"] == item["definition"]
    assert duplicate["inventoryId"] == first["inventoryId"]
    assert duplicate["duplicate"] and duplicate["refund"] == 25
    assert balance(user) == 2925
    assert length(Shop.inventory(user)) == 1
  end

  defp allow_shop_admin(user) do
    upstream()
    Application.put_env(:core, :team_json, Jason.encode!(%{user => ["lead"]}))
    Application.put_env(:core, :shop_admin_ids_json, Jason.encode!([user]))
  end

  test "admin deletion prunes cases, preserves paid equipment and cannot be resurrected", %{
    user: user,
    other: other
  } do
    allow_shop_admin(user)
    id = "theme-aura-graphite-still"
    {:ok, bought} = Shop.purchase(user, id, key(), 1)
    {:ok, _} = Shop.equip(user, "theme", bought["inventoryId"], key())
    attrs = %{"items" => [%{"id" => id, "expected_revision" => 1}], "action" => "delete"}
    assert {:error, :forbidden} = Core.ShopManagement.batch(other, attrs, key())
    assert json_response(post(request(other), "/shop/admin/batch", attrs), 403)
    op = key()
    assert {:ok, result} = Core.ShopManagement.batch(user, attrs, op)
    assert {:ok, ^result} = Core.ShopManagement.batch(user, attrs, op)
    assert one("SELECT deleted FROM shop_items WHERE id=$1", [id])["deleted"]

    assert Enum.all?(Shop.catalog()["cases"], fn c ->
             Enum.all?(c["pool"], &(&1["item_id"] != id))
           end)

    assert {:ok, admin} = Shop.admin_catalog(user)
    refute Enum.any?(admin["items"], &(&1["id"] == id))
    assert [%{"inventoryId" => inventory}] = Shop.equipped(user)
    assert inventory == bought["inventoryId"]
    assert balance(user) == 2960

    assert {:error, :not_found} =
             Shop.save(user, "item", id, %{"expected_revision" => 2, "enabled" => true}, key())

    assert {:ok, :ok} = transaction(&Core.ReleaseCatalog.install!/0)
    refute Enum.any?(Shop.catalog()["items"], &(&1["id"] == id))
  end

  test "bulk updates are atomic, revision checked and empty cases are disabled", %{user: user} do
    allow_shop_admin(user)
    ids = ["theme-aura-graphite-still", "theme-aura-obsidian-still"]
    # Pick a second real theme without depending on artwork naming.
    second =
      Enum.find(Shop.catalog()["items"], &(&1["category"] == "theme" and &1["id"] != hd(ids)))[
        "id"
      ]

    ids = [hd(ids), second]

    attrs = %{
      "items" => Enum.map(ids, &%{"id" => &1, "expected_revision" => 1}),
      "action" => "update",
      "changes" => %{"price" => 77}
    }

    stale =
      put_in(attrs, ["items"], [
        %{"id" => hd(ids), "expected_revision" => 1},
        %{"id" => second, "expected_revision" => 99}
      ])

    assert {:error, :catalog_changed} = Core.ShopManagement.batch(user, stale, key())
    assert one("SELECT price FROM shop_items WHERE id=$1", [hd(ids)])["price"] == 40
    assert {:ok, _} = Core.ShopManagement.batch(user, attrs, key())

    assert Enum.all?(
             rows("SELECT price,revision FROM shop_items WHERE id=ANY($1)", [ids]),
             &(&1["price"] == 77 and &1["revision"] == 2)
           )

    query("INSERT INTO shop_cases(id,name,price,pool) VALUES('single-delete','Single',50,$1)", [
      [%{"item_id" => hd(ids), "weight" => 1}]
    ])

    assert {:ok, _} =
             Core.ShopManagement.batch(
               user,
               %{"items" => [%{"id" => hd(ids), "expected_revision" => 2}], "action" => "delete"},
               key()
             )

    refute one("SELECT enabled FROM shop_cases WHERE id='single-delete'")["enabled"]
    assert {:error, :not_found} = Shop.open(user, "single-delete", key(), 2)
  end

  test "grant by exact nickname is privileged, audited and never duplicates ownership", %{
    user: user,
    other: other
  } do
    allow_shop_admin(user)
    nickname = Repo.get!(Core.Accounts.Profile, other).nickname
    id = "theme-aura-graphite-still"

    assert {:error, :forbidden} =
             Core.ShopManagement.grant(other, id, %{"nickname" => nickname}, key())

    assert {:error, :not_found} =
             Core.ShopManagement.grant(user, id, %{"nickname" => "unknown-nickname"}, key())

    op = key()
    assert {:ok, first} = Core.ShopManagement.grant(user, id, %{"nickname" => nickname}, op)
    assert {:ok, ^first} = Core.ShopManagement.grant(user, id, %{"nickname" => nickname}, op)
    assert first["recipientId"] == other
    refute first["alreadyOwned"]
    assert {:ok, second} = Core.ShopManagement.grant(user, id, %{"nickname" => nickname}, key())
    assert second["alreadyOwned"] and second["inventoryId"] == first["inventoryId"]
    assert length(Shop.inventory(other)) == 1
    assert balance(user) == 3000 and balance(other) == 0
    assert one("SELECT count(*)::int AS n FROM shop_audit WHERE action='item_grant'")["n"] == 2
  end

  test "privileged creator can keep an animated custom pet in own inventory without sale", %{
    user: user,
    other: other
  } do
    allow_shop_admin(user)

    assert {:ok, _} =
             Core.PetProjects.save(
               user,
               "private-pet",
               %{"project" => pet_project(), "expected_revision" => 0},
               key()
             )

    attrs = %{
      "expected_project_revision" => 1,
      "expected_revision" => 0,
      "enabled" => false,
      "add_to_inventory" => true
    }

    assert {:error, :forbidden} = Core.PetProjects.publish(other, "private-pet", attrs, key())
    op = key()
    assert {:ok, created} = Core.PetProjects.publish(user, "private-pet", attrs, op)
    assert {:ok, ^created} = Core.PetProjects.publish(user, "private-pet", attrs, op)
    assert created["inventoryId"]
    refute created["item"]["enabled"]
    assert length(Shop.inventory(user)) == 1
    assert {:ok, _} = Shop.equip(user, "pet", created["inventoryId"], key())
    assert balance(user) == 3000
    assert {:ok, _} = Core.PetProjects.resource(created["publicationId"], "project")
    assert {:ok, :ok} = transaction(&Core.ReleaseCatalog.install!/0)
    assert length(Shop.inventory(user)) == 1
  end
end
