defmodule Auth.Sessions do
  import Ecto.Query
  alias Auth.Accounts.{RefreshToken, User}
  alias Auth.Repo

  def active?(user_id, session_id) do
    with {:ok, user_id} <- Ecto.UUID.cast(user_id),
         {:ok, session_id} <- Ecto.UUID.cast(session_id),
         %User{} = user <- Repo.get(User, user_id),
         false <- Auth.Accounts.banned?(user) do
      now = DateTime.utc_now()

      Repo.exists?(
        from t in RefreshToken,
          where:
            t.user_id == ^user_id and t.session_id == ^session_id and
              is_nil(t.revoked_at) and t.expires_at > ^now
      )
    else
      _ -> false
    end
  end

  def id_for(raw) when is_binary(raw) do
    hash = :crypto.hash(:sha256, raw) |> Base.encode16(case: :lower)

    case Repo.get_by(RefreshToken, token_hash: hash) do
      nil -> nil
      token -> token.session_id
    end
  end

  def id_for(_), do: nil

  @doc false
  def revoke_all_locked!(user_id) do
    Auth.Security.invalidate!(user_id)
    now = DateTime.utc_now() |> DateTime.truncate(:microsecond)

    {_, ids} =
      from(t in RefreshToken,
        where: t.user_id == ^user_id and is_nil(t.revoked_at),
        select: t.session_id
      )
      |> Repo.update_all(set: [revoked_at: now])

    Enum.uniq(ids)
  end

  def revoke(user_id, ids) do
    ids = Enum.reject(ids, &is_nil/1) |> Enum.uniq()
    now = DateTime.utc_now() |> DateTime.truncate(:microsecond)

    Repo.transaction(fn ->
      Auth.Security.lock!(user_id)
      Auth.Security.invalidate!(user_id)

      for id <- Enum.sort(ids),
          do:
            Ecto.Adapters.SQL.query!(
              Repo,
              "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
              [id]
            )

      from(t in RefreshToken,
        where: t.user_id == ^user_id and t.session_id in ^ids and is_nil(t.revoked_at)
      )
      |> Repo.update_all(set: [revoked_at: now])
    end)

    for id <- ids, do: Auth.Events.publish_session_revoked(user_id, id)
    :ok
  end

  def revoke_raw(raw) when is_binary(raw) do
    hash = :crypto.hash(:sha256, raw) |> Base.encode16(case: :lower)

    case Repo.get_by(RefreshToken, token_hash: hash) do
      nil -> :ok
      token -> revoke(token.user_id, [token.session_id])
    end
  end

  def revoke_raw(_), do: :ok

  def revoke_others(user_id, raw) do
    Repo.transaction(fn ->
      Auth.Security.lock!(user_id)

      candidate =
        case raw do
          {:session, sid} -> sid
          _ -> id_for(raw)
        end

      except =
        case candidate do
          nil -> nil
          id -> if active?(user_id, id), do: id, else: nil
        end

      ids =
        Repo.all(
          from t in RefreshToken,
            where: t.user_id == ^user_id and is_nil(t.revoked_at),
            select: t.session_id
        )

      revoke(user_id, Enum.reject(ids, &(&1 == except)))
    end)

    :ok
  end
end
