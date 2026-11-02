defmodule Auth.SecurityConcurrencyTest do
  use ExUnit.Case, async: false
  import Ecto.Query
  alias Auth.{Accounts, Codes, Repo}
  alias Ecto.Adapters.SQL.Sandbox

  defp outside(fun), do: Sandbox.unboxed_run(Repo, fun)

  test "parallel code verification and password revocation cannot leave a resurrected session" do
    {:ok, user} =
      outside(fn ->
        Accounts.register(%{
          "email" => "race-#{Ecto.UUID.generate()}@example.test",
          "nickname" => "race#{System.unique_integer([:positive])}",
          "password" => "Old-password-123"
        })
      end)

    on_exit(fn ->
      outside(fn ->
        Repo.delete_all(from c in Auth.Accounts.EmailChallenge, where: c.user_id == ^user.id)
        Repo.delete_all(from t in Auth.Accounts.RefreshToken, where: t.user_id == ^user.id)
        Repo.delete_all(from u in Auth.Accounts.User, where: u.id == ^user.id)
      end)
    end)

    {:ok, draft, code} =
      outside(fn ->
        Codes.start_email_change(user, "controlled-#{user.id}@example.test", "Old-password-123")
      end)

    supervisor = start_supervised!(Task.Supervisor)
    owner = self()

    verify =
      Task.Supervisor.async_nolink(supervisor, fn ->
        outside(fn ->
          send(owner, {:ready, self()})

          receive do
            :go -> :ok
          end

          case Codes.verify(draft.id, code) do
            {:ok, verified, :email_changed} -> Accounts.open_session(verified)
            error -> error
          end
        end)
      end)

    revoke =
      Task.Supervisor.async_nolink(supervisor, fn ->
        outside(fn ->
          send(owner, {:ready, self()})

          receive do
            :go -> :ok
          end

          Accounts.change_password(user.id, "Old-password-123", "New-password-123", nil)
        end)
      end)

    for _ <- 1..2, do: assert_receive({:ready, _})
    send(verify.pid, :go)
    send(revoke.pid, :go)
    result = Task.await(verify, 15_000)
    assert :ok = Task.await(revoke, 15_000)

    outside(fn ->
      case result do
        {:ok, %{raw: raw}} -> refute Auth.Sessions.active?(user.id, Auth.Sessions.id_for(raw))
        {:error, reason} -> assert reason in [:not_found, :unauthorized]
      end

      assert {:error, :not_found} = Codes.verify(draft.id, code)
    end)
  end
end
