defmodule Auth.Security do
  import Ecto.Query
  alias Auth.Accounts.{User, EmailChallenge}
  alias Auth.Repo

  # Lock order: user, session, challenge. Revocation and session issuance share it.
  def lock!(id) do
    case Repo.one(from u in User, where: u.id == ^id, lock: "FOR UPDATE") do
      nil -> Repo.rollback(:unauthorized)
      user -> user
    end
  end

  def invalidate!(id) do
    now = DateTime.utc_now() |> DateTime.truncate(:microsecond)
    from(u in User, where: u.id == ^id) |> Repo.update_all(inc: [security_version: 1])

    from(c in EmailChallenge, where: c.user_id == ^id and is_nil(c.consumed_at))
    |> Repo.update_all(set: [consumed_at: now])

    :ok
  end

  def current?(challenge, user),
    do: challenge.security_version == user.security_version and not Auth.Accounts.banned?(user)
end
