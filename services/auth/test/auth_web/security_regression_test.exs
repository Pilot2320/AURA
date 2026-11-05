defmodule AuthWeb.SecurityRegressionTest do
  use AuthWeb.ConnCase, async: false
  alias Auth.{Accounts, Codes, Repo}

  setup do
    :sys.replace_state(Auth.RateLimit, fn state -> %{state | buckets: %{}} end)
    id = String.replace(Ecto.UUID.generate(), "-", "")

    {:ok, user} =
      Accounts.register(%{
        "email" => "#{id}@example.test",
        "nickname" => "a#{String.slice(id, 0, 15)}",
        "password" => "Original-password-123"
      })

    %{user: user}
  end

  test "password change rejects old email and login codes, including resend", %{user: user} do
    {:ok, email, code} =
      Codes.start_email_change(user, "new-#{user.id}@example.test", "Original-password-123")

    {:ok, login, login_code} = Codes.start_login(user)
    raw = Accounts.issue_refresh(user)

    :ok =
      Accounts.change_password(user.id, "Original-password-123", "Replacement-password-123", nil)

    refute Auth.Sessions.active?(user.id, Auth.Sessions.id_for(raw))
    assert {:error, :not_found} = Codes.verify(email.id, code)
    assert {:error, :not_found} = Codes.resend(email.id)
    assert {:error, :not_found} = Codes.verify(login.id, login_code)
    assert Accounts.get_user!(user.id).email == user.email
    assert {:ok, current} = Accounts.authenticate(user.email, "Replacement-password-123")
    assert {:ok, fresh, fresh_code} = Codes.start_login(current)
    assert {:ok, verified, :login} = Codes.verify(fresh.id, fresh_code)
    assert {:ok, %{raw: new_raw}} = Accounts.open_session(verified)
    assert Auth.Sessions.active?(user.id, Auth.Sessions.id_for(new_raw))
  end

  test "logout revokes pending codes and closes verify-to-session race", %{user: user} do
    {:ok, login, code} = Codes.start_login(user)
    {:ok, verified, :login} = Codes.verify(login.id, code)
    raw = Accounts.issue_refresh(user)
    :ok = Accounts.revoke_refresh(raw)
    assert {:error, :unauthorized} = Accounts.open_session(verified)
    assert {:error, :unauthorized} = Codes.start_login(user)
    current = Accounts.get_user!(user.id)

    {:ok, draft, draft_code} =
      Codes.start_email_change(current, "target-#{user.id}@example.test", "Original-password-123")

    :ok = Accounts.revoke_others(user.id, nil)
    assert {:error, :not_found} = Codes.verify(draft.id, draft_code)
    assert {:error, :not_found} = Codes.resend(draft.id)
  end

  test "successful email change consumes other addresses' pending changes", %{user: user} do
    {:ok, first, first_code} =
      Codes.start_email_change(user, "first-#{user.id}@example.test", "Original-password-123")

    {:ok, second, second_code} =
      Codes.start_email_change(user, "second-#{user.id}@example.test", "Original-password-123")

    assert {:ok, updated, :email_changed} = Codes.verify(first.id, first_code)
    assert {:ok, _} = Accounts.open_session(updated)
    assert {:error, :not_found} = Codes.verify(second.id, second_code)
    assert Accounts.get_user!(user.id).email == first.email
  end

  test "registration still verifies and security version cannot be supplied by client" do
    attrs = %{
      "email" => "#{Ecto.UUID.generate()}@example.test",
      "nickname" => "reg#{System.unique_integer([:positive])}",
      "password" => "Some-password-123",
      "security_version" => 12345
    }

    {:ok, draft, code} = Codes.start_register(attrs)
    assert {:ok, user, :registered} = Codes.verify(draft.id, code)
    assert user.security_version == 0
    assert {:ok, _} = Accounts.open_session(user)
  end

  test "IP budget blocks before validation/hash and cannot be bypassed by changing email or XFF" do
    conn = %{build_conn() | remote_ip: {192, 0, 2, 11}}
    for _ <- 1..120, do: assert(Auth.RateLimit.allow?({:ip, conn.remote_ip}, 120, 60_000))

    response =
      conn
      |> put_req_header("x-forwarded-for", "198.51.100.99")
      |> post("/auth/register", %{
        email: "fresh@example.test",
        password: String.duplicate("x", 500_000)
      })

    assert json_response(response, 429)["error"]["code"] == "rate_limited"
    assert get_resp_header(response, "retry-after") == ["60"]
  end

  test "trusted gateway distinguishes client IPs; unauthenticated headers cannot select a bucket" do
    old = Application.get_env(:auth, :internal_token)
    on_exit(fn -> Application.put_env(:auth, :internal_token, old) end)
    Application.put_env(:auth, :internal_token, "security-test-proxy-token")
    for _ <- 1..120, do: assert(Auth.RateLimit.allow?({:ip, {192, 0, 2, 20}}, 120, 60_000))
    base = build_conn() |> put_req_header("x-aura-proxy-token", "security-test-proxy-token")
    blocked = base |> put_req_header("x-aura-client-ip", "192.0.2.20") |> post("/auth/login", %{})
    assert json_response(blocked, 429)
    allowed = base |> put_req_header("x-aura-client-ip", "192.0.2.21") |> post("/auth/login", %{})
    assert json_response(allowed, 401)

    forged =
      build_conn() |> put_req_header("x-aura-client-ip", "192.0.2.20") |> post("/auth/login", %{})

    assert json_response(forged, 401)
  end

  test "full password budget rejects registration before Argon2 and persists no challenge" do
    owner = self()
    supervisor = start_supervised!(Task.Supervisor)

    jobs =
      for _ <- 1..4 do
        Task.Supervisor.async_nolink(supervisor, fn ->
          Auth.RateLimit.password_work(fn ->
            send(owner, {:holding, self()})

            receive do
              :release -> :ok
            end
          end)
        end)
      end

    for _ <- jobs, do: assert_receive({:holding, _})

    attrs = %{
      "email" => "budget-#{Ecto.UUID.generate()}@example.test",
      "nickname" => "budget#{System.unique_integer([:positive])}",
      "password" => "Some-password-123"
    }

    assert {:error, :rate_limited} = Codes.start_register(attrs)
    refute Repo.get_by(Auth.Accounts.EmailChallenge, email: attrs["email"])
    for job <- jobs, do: send(job.pid, :release)
    for job <- jobs, do: assert(Task.await(job) == :ok)
  end

  test "rate increments are atomic, expired buckets are removed, storage is bounded" do
    key = {:race, Ecto.UUID.generate()}
    supervisor = start_supervised!(Task.Supervisor)

    jobs =
      for _ <- 1..30,
          do:
            Task.Supervisor.async_nolink(supervisor, fn ->
              Auth.RateLimit.allow?(key, 10, 60_000)
            end)

    assert Enum.count(Enum.map(jobs, &Task.await/1), & &1) == 10
    now = System.monotonic_time(:millisecond)

    :sys.replace_state(Auth.RateLimit, fn state ->
      %{state | buckets: Map.new(1..10_000, &{&1, {1, now + 60_000}})}
    end)

    refute Auth.RateLimit.allow?(:overflow, 1, 60_000)
    assert map_size(:sys.get_state(Auth.RateLimit).buckets) == 10_000

    :sys.replace_state(Auth.RateLimit, fn state ->
      %{state | buckets: %{expired: {1, now - 1}}}
    end)

    send(Auth.RateLimit, :clean)
    assert :sys.get_state(Auth.RateLimit).buckets == %{}
  end

  test "crashed password worker releases its monitored slot" do
    owner = self()
    supervisor = start_supervised!(Task.Supervisor)

    job =
      Task.Supervisor.async_nolink(supervisor, fn ->
        Auth.RateLimit.password_work(fn ->
          send(owner, :holding)

          receive do
            :never -> :ok
          end
        end)
      end)

    assert_receive :holding
    Process.exit(job.pid, :kill)
    assert_receive {:DOWN, _, :process, _, :killed}
    # Monitor delivery to the limiter and to the test can be scheduled separately.
    assert Enum.any?(1..20, fn _ -> :sys.get_state(Auth.RateLimit).workers == %{} end)
  end
end
