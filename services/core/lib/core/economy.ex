defmodule Core.Economy do
  @moduledoc "Integer Aurons, durable idempotency and append-only application ledger."
  import Core.EconomyDB

  def day(now \\ DateTime.utc_now()), do: now |> DateTime.add(10800) |> DateTime.to_date()

  def next_midnight(now \\ DateTime.utc_now()) do
    DateTime.new!(Date.add(day(now), 1), ~T[00:00:00]) |> DateTime.add(-10800)
  end

  def ensure(user) do
    case one("SELECT verified FROM auron_accounts WHERE user_id=$1", [uuid(user)]) do
      %{"verified" => true} ->
        {:ok, :exists}

      _ ->
        with {:ok, identity} <- Core.EconomyIdentity.fetch(user) do
          if match?({:error, :not_found}, Core.Accounts.get_user(user)) and
               is_binary(identity["nickname"]) do
            Core.Accounts.upsert_registered(%{
              "userId" => user,
              "email" => identity["email"],
              "nickname" => identity["nickname"]
            })
          end

          transaction(fn -> register!(user, identity) end)
        end
    end
  end

  def register!(user, identity) do
    code = :crypto.strong_rand_bytes(18) |> Base.url_encode64(padding: false)
    at = identity["registeredAt"] |> parse_time()

    query(
      "INSERT INTO auron_accounts(user_id,referral_code,registered_at,verified) VALUES($1,$2,$3,$4) ON CONFLICT(user_id) DO UPDATE SET verified=EXCLUDED.verified,registered_at=LEAST(auron_accounts.registered_at,EXCLUDED.registered_at)",
      [uuid(user), code, at, identity["verified"] == true]
    )

    referral = identity["referralCode"]

    if is_binary(referral) do
      inviter =
        one(
          "SELECT user_id::text AS id FROM auron_accounts WHERE referral_code=$1 AND verified=true",
          [referral]
        )

      if inviter && inviter["id"] != user do
        query(
          "INSERT INTO auron_referrals(invitee_id,inviter_id) VALUES($1,$2) ON CONFLICT DO NOTHING",
          [uuid(user), uuid(inviter["id"])]
        )
      end
    end

    :ok
  end

  def wallet(user) do
    with {:ok, _} <- ensure(user), {:ok, _} <- activity(user, "login", "daily") do
      transaction(fn ->
        Map.merge(account!(user), %{
          "currency" => "AURON",
          "dailyLogin" => 100,
          "nicknamePrice" => 350,
          "day" => day(),
          "resetsAt" => next_midnight(),
          "tasks" => tasks(user)
        })
      end)
    end
  end

  def account!(user) do
    row =
      one(
        "SELECT a.balance,a.verified,a.closed FROM auron_accounts a JOIN profiles p ON p.id=a.user_id WHERE a.user_id=$1",
        [uuid(user)]
      )

    check!(row != nil and row["verified"] == true, :email_unverified)
    check!(row["closed"] == false, :account_closed)
    Map.drop(row, ["closed"])
  end

  def change!(user, delta, reason, reference) when is_integer(delta) and delta != 0 do
    account!(user)

    existing =
      one("SELECT balance FROM auron_ledger WHERE user_id=$1 AND reason=$2 AND reference=$3", [
        uuid(user),
        reason,
        reference
      ])

    if existing do
      account!(user)["balance"]
    else
      row =
        one(
          "UPDATE auron_accounts SET balance=balance+$2 WHERE user_id=$1 AND balance+$2 BETWEEN 0 AND 9000000000000 RETURNING balance",
          [uuid(user), delta]
        )

      check!(row != nil, :insufficient_aurons)

      query(
        "INSERT INTO auron_ledger(user_id,delta,balance,reason,reference) VALUES($1,$2,$3,$4,$5)",
        [uuid(user), delta, row["balance"], reason, reference]
      )

      row["balance"]
    end
  end

  def operation(user, key, payload, fun) do
    if is_binary(key) and byte_size(key) in 16..100 and Regex.match?(~r/^[a-zA-Z0-9_-]+$/, key) do
      fingerprint =
        :crypto.hash(:sha256, :erlang.term_to_binary(payload, [:deterministic]))
        |> Base.encode16()

      transaction(fn ->
        account!(user)

        case one("SELECT fingerprint,result FROM auron_operations WHERE user_id=$1 AND key=$2", [
               uuid(user),
               key
             ]) do
          nil ->
            result = fun.() |> Jason.encode!() |> Jason.decode!()

            query(
              "INSERT INTO auron_operations(user_id,key,fingerprint,result) VALUES($1,$2,$3,$4)",
              [uuid(user), key, fingerprint, result]
            )

            result

          row ->
            check!(row["fingerprint"] == fingerprint, :idempotency_conflict)
            row["result"]
        end
      end)
    else
      {:error, :idempotency_required}
    end
  end

  def gift(user, recipient, amount, key) do
    with true <-
           is_integer(amount) and amount in 1..1_000_000 and user != recipient and
             match?({:ok, _}, Ecto.UUID.cast(recipient)),
         {:ok, _} <- ensure(user),
         {:ok, _} <- ensure(recipient) do
      operation(user, key, {"gift", recipient, amount}, fn ->
        check!(match?({:ok, _}, Core.Accounts.get_user(recipient)), :not_found)
        ref = user <> ":" <> key
        balance = change!(user, -amount, "gift_sent", ref)
        change!(recipient, amount, "gift_received", ref)
        %{"balance" => balance, "recipientId" => recipient, "amount" => amount}
      end)
    else
      false -> {:error, :invalid_economy_request}
      error -> error
    end
  end

  def history(user, before_id) do
    cursor =
      case Integer.parse(to_string(before_id || "9223372036854775807")) do
        {n, ""} when n > 0 and n <= 9_223_372_036_854_775_807 -> n
        _ -> 9_223_372_036_854_775_807
      end

    rows(
      "SELECT id::text,delta,balance,reason,reference,created_at FROM auron_ledger WHERE user_id=$1 AND id<$2 ORDER BY id DESC LIMIT 50",
      [uuid(user), cursor]
    )
  end

  def activity(user, action, source, now \\ DateTime.utc_now()) do
    transaction(fn ->
      account =
        one("SELECT verified FROM auron_accounts WHERE user_id=$1 AND closed=false", [uuid(user)])

      if account && account["verified"] do
        today = day(now)

        query(
          "INSERT INTO auron_days(user_id,day,tasks) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
          [uuid(user), today, Core.DailyTasks.for_day(today)]
        )

        # Counts stop at task targets. Client cannot submit activity through HTTP.
        count =
          one(
            "SELECT count(*)::integer AS n FROM auron_activity WHERE user_id=$1 AND day=$2 AND action=$3",
            [uuid(user), today, action]
          )["n"]

        if count < 10,
          do:
            query(
              "INSERT INTO auron_activity(user_id,day,action,source) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
              [uuid(user), today, action, source]
            )

        if action == "login", do: change!(user, 100, "daily_login", Date.to_iso8601(today))

        if action == "login" do
          query(
            "UPDATE auron_referrals r SET qualified_at=$2,due_day=$3 FROM auron_accounts a WHERE r.invitee_id=$1 AND a.user_id=r.invitee_id AND r.qualified_at IS NULL AND $2 >= a.registered_at + interval '24 hours'",
            [uuid(user), now, Date.add(today, 1)]
          )
        end
      end

      :ok
    end)
  end

  def tasks(user) do
    row = one("SELECT tasks FROM auron_days WHERE user_id=$1 AND day=$2", [uuid(user), day()])

    for task <- (row && row["tasks"]) || [] do
      progress =
        one(
          "SELECT count(*)::integer AS n FROM auron_activity WHERE user_id=$1 AND day=$2 AND action=$3",
          [uuid(user), day(), task["action"]]
        )["n"]

      paid =
        one(
          "SELECT id FROM auron_ledger WHERE user_id=$1 AND reason='daily_task' AND reference=$2",
          [uuid(user), "#{day()}:#{task["id"]}"]
        )

      Map.merge(task, %{"progress" => min(progress, task["target"]), "claimed" => paid != nil})
    end
  end

  def claim(user, task_id, key, expected_day \\ Date.to_iso8601(day()))

  def claim(user, task_id, key, expected_day) when is_binary(expected_day) do
    with {:ok, _} <- wallet(user) do
      operation(user, key, {"task", expected_day, task_id}, fn ->
        check!(expected_day == Date.to_iso8601(day()), :task_day_expired)
        task = Enum.find(tasks(user), &(&1["id"] == task_id))
        check!(task != nil and task["progress"] >= task["target"], :task_incomplete)
        balance = change!(user, task["reward"], "daily_task", "#{day()}:#{task_id}")
        %{"balance" => balance, "taskId" => task_id, "day" => expected_day}
      end)
    end
  end

  def claim(_, _, _, _), do: {:error, :invalid_economy_request}

  def referrals(user) do
    with {:ok, _} <- ensure(user) do
      code =
        one("SELECT referral_code FROM auron_accounts WHERE user_id=$1", [uuid(user)])[
          "referral_code"
        ]

      counts =
        rows(
          "SELECT CASE WHEN paid_at IS NOT NULL THEN 'paid' WHEN qualified_at IS NOT NULL THEN 'qualified' ELSE 'pending' END AS status,count(*)::integer AS count FROM auron_referrals WHERE inviter_id=$1 GROUP BY 1",
          [uuid(user)]
        )

      {:ok,
       %{"code" => code, "path" => "/register?ref=" <> code, "reward" => 150, "counts" => counts}}
    end
  end

  def close_account(user) do
    transaction(fn ->
      case Core.TournamentPrizes.deletable?(user) do
        :ok -> :ok
        {:error, reason} -> Core.Repo.rollback(reason)
      end

      old = one("SELECT closed FROM auron_accounts WHERE user_id=$1", [uuid(user)])
      check!(is_nil(old) or old["closed"] == false, :account_closed)
      code = :crypto.strong_rand_bytes(18) |> Base.url_encode64(padding: false)

      query(
        "INSERT INTO auron_accounts(user_id,referral_code,registered_at,verified,closed) VALUES($1,$2,now(),false,true) ON CONFLICT(user_id) DO UPDATE SET closed=true",
        [uuid(user), code]
      )

      :ok
    end)
  end

  def reopen_account(user),
    do:
      transaction(fn ->
        query("UPDATE auron_accounts SET closed=false WHERE user_id=$1", [uuid(user)])
        :ok
      end)

  def settle_referrals(now \\ DateTime.utc_now()) do
    due =
      rows(
        "SELECT invitee_id::text,inviter_id::text FROM auron_referrals WHERE paid_at IS NULL AND due_day<=$1 ORDER BY checked_at NULLS FIRST,due_day LIMIT 100",
        [day(now)]
      )

    for row <- due do
      query("UPDATE auron_referrals SET checked_at=$2 WHERE invitee_id=$1", [
        uuid(row["invitee_id"]),
        DateTime.to_naive(now)
      ])

      with {:ok, %{"verified" => true, "banned" => false}} <-
             Core.EconomyIdentity.fetch(row["invitee_id"]),
           {:ok, %{"verified" => true, "banned" => false}} <-
             Core.EconomyIdentity.fetch(row["inviter_id"]) do
        transaction(fn ->
          pending =
            one("SELECT paid_at FROM auron_referrals WHERE invitee_id=$1 FOR UPDATE", [
              uuid(row["invitee_id"])
            ])

          if pending && is_nil(pending["paid_at"]) do
            change!(row["inviter_id"], 150, "referral", row["invitee_id"])

            query("UPDATE auron_referrals SET paid_at=now() WHERE invitee_id=$1", [
              uuid(row["invitee_id"])
            ])
          end
        end)
      end
    end

    :ok
  end

  defp parse_time(raw) do
    case DateTime.from_iso8601(to_string(raw)) do
      {:ok, at, _} -> at
      _ -> DateTime.utc_now()
    end
  end
end
