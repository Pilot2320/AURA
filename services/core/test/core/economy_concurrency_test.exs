defmodule Core.EconomyConcurrencyTest do
  use ExUnit.Case, async: false
  import Core.EconomyDB
  alias Ecto.Adapters.SQL.Sandbox
  alias Core.{Repo, Economy, Shop}

  defp outside(fun), do: Sandbox.unboxed_run(Repo, fun)

  defp fixture(balance) do
    id = Ecto.UUID.generate()

    outside(fn ->
      Core.Accounts.upsert_registered(%{
        "userId" => id,
        "email" => id <> "@test.invalid",
        "nickname" => "race" <> String.slice(id, 0, 8)
      })

      transaction(fn ->
        Economy.register!(id, %{"registeredAt" => "2026-01-01T00:00:00Z", "verified" => true})
        if balance > 0, do: Economy.change!(id, balance, "fixture", "race")
      end)
    end)

    id
  end

  defp cleanup(ids, item \\ nil, box \\ nil) do
    outside(fn ->
      for table <- [
            "shop_equipment",
            "shop_inventory",
            "auron_operations",
            "auron_ledger",
            "auron_accounts",
            "profiles"
          ] do
        column = if table == "profiles", do: "id", else: "user_id"
        query("DELETE FROM #{table} WHERE #{column}=ANY($1)", [Enum.map(ids, &uuid/1)])
      end

      if box, do: query("DELETE FROM shop_cases WHERE id=$1", [box])
      if item, do: query("DELETE FROM shop_items WHERE id=$1", [item])
    end)
  end

  defp race(functions) do
    supervisor = start_supervised!({Task.Supervisor, name: __MODULE__.Tasks})

    tasks =
      for fun <- functions, do: Task.Supervisor.async_nolink(supervisor, fn -> outside(fun) end)

    Enum.map(tasks, &Task.await(&1, 15000))
  end

  test "two independent connections cannot spend the same balance twice" do
    sender = fixture(100)
    recipients = [fixture(0), fixture(0)]
    on_exit(fn -> cleanup([sender | recipients]) end)

    results =
      race(
        for recipient <- recipients,
            do: fn -> Economy.gift(sender, recipient, 75, Ecto.UUID.generate()) end
      )

    assert Enum.count(results, &match?({:ok, _}, &1)) == 1
    assert Enum.count(results, &(&1 == {:error, :insufficient_aurons})) == 1

    outside(fn ->
      assert one("SELECT balance FROM auron_accounts WHERE user_id=$1", [uuid(sender)])["balance"] ==
               25

      assert one("SELECT sum(balance)::bigint AS n FROM auron_accounts WHERE user_id=ANY($1)", [
               Enum.map([sender | recipients], &uuid/1)
             ])["n"] == 100
    end)
  end

  test "simultaneous retries of one case operation return exactly one persisted draw" do
    user = fixture(15)
    item = "race-" <> String.replace(Ecto.UUID.generate(), "-", "")
    box = item <> "-case"
    op = Ecto.UUID.generate()

    outside(fn ->
      query(
        "INSERT INTO shop_items(id,category,rarity,name,price,definition) VALUES($1,'pet','blue','Race pet',10,$2)",
        [item, %{"renderer_key" => "race", "species" => "kitten"}]
      )

      query("INSERT INTO shop_cases(id,name,price,pool) VALUES($1,'Race case',10,$2)", [
        box,
        [%{"item_id" => item, "weight" => 1}]
      ])
    end)

    on_exit(fn -> cleanup([user], item, box) end)
    results = race([fn -> Shop.open(user, box, op, 1) end, fn -> Shop.open(user, box, op, 1) end])
    assert [{:ok, first}, {:ok, second}] = results
    assert first == second

    outside(fn ->
      assert one("SELECT balance FROM auron_accounts WHERE user_id=$1", [uuid(user)])["balance"] ==
               5

      assert length(Shop.inventory(user)) == 1
      assert {:error, :insufficient_aurons} = Shop.open(user, box, Ecto.UUID.generate(), 1)
    end)
  end
end
