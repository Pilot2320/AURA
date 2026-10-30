defmodule Core.Tournaments do
  import Ecto.Query
  alias Core.Repo
  alias Core.Tournaments.{Entry, Tournament}

  def create(guild_id, user_id, attrs) do
    with :ok <- Core.Guilds.manage?(guild_id, user_id) do
      %Tournament{guild_id: guild_id}
      |> Tournament.changeset(attrs)
      |> Repo.insert()
      |> case do
        {:ok, tournament} ->
          payload = present(tournament, user_id)
          broadcast(tournament, payload)
          {:ok, payload}

        error ->
          error
      end
    end
  end

  def upcoming(guild_id, user_id) do
    with :ok <- Core.Guilds.member?(guild_id, user_id) do
      tournament =
        from(t in Tournament,
          where: t.guild_id == ^guild_id and t.status == "scheduled",
          order_by: [asc: t.starts_at],
          limit: 1
        )
        |> Repo.one()

      {:ok, tournament && present(tournament, user_id)}
    end
  end

  def join(tournament_id, user_id) do
    with %Tournament{} = tournament <- Repo.get(Tournament, tournament_id),
         :ok <- Core.Guilds.member?(tournament.guild_id, user_id) do
      Repo.transaction(fn ->
        locked =
          Repo.one!(from t in Tournament, where: t.id == ^tournament.id, lock: "FOR UPDATE")

        cond do
          status(locked) != "scheduled" ->
            Repo.rollback(:conflict)

          entered?(locked.id, user_id) ->
            present(locked, user_id)

          count(locked.id) >= locked.teams_max ->
            Repo.rollback(:full)

          true ->
            %Entry{}
            |> Ecto.Changeset.change(%{tournament_id: locked.id, user_id: user_id})
            |> Repo.insert!()

            present(locked, user_id)
        end
      end)
      |> case do
        {:ok, payload} ->
          if payload.joined, do: broadcast(tournament, %{payload | joined: false})
          {:ok, payload}

        {:error, reason} ->
          {:error, reason}
      end
    else
      nil -> {:error, :not_found}
      other -> other
    end
  end

  def leave(tournament_id, user_id) do
    with %Tournament{} = tournament <- Repo.get(Tournament, tournament_id),
         :ok <- Core.Guilds.member?(tournament.guild_id, user_id) do
      Repo.transaction(fn ->
        locked =
          Repo.one!(from t in Tournament, where: t.id == ^tournament.id, lock: "FOR UPDATE")

        if status(locked) != "scheduled", do: Repo.rollback(:conflict)

        from(e in Entry, where: e.tournament_id == ^locked.id and e.user_id == ^user_id)
        |> Repo.delete_all()

        present(locked, user_id)
      end)
      |> case do
        {:ok, payload} ->
          broadcast(tournament, %{payload | joined: false})
          {:ok, payload}

        error ->
          error
      end
    else
      nil -> {:error, :not_found}
      other -> other
    end
  end

  def cancel(id, user_id), do: transition(id, user_id, "cancelled", %{})
  def finish(id, user_id, attrs), do: transition(id, user_id, "finished", attrs)

  defp transition(id, user_id, target, attrs) do
    with %Tournament{} = tournament <- Repo.get(Tournament, id),
         :ok <- Core.Guilds.manage?(tournament.guild_id, user_id) do
      Repo.transaction(fn ->
        locked = Repo.one!(from t in Tournament, where: t.id == ^id, lock: "FOR UPDATE")
        current = status(locked)

        if current in ["finished", "cancelled"] or (target == "finished" and current != "live"),
          do: Repo.rollback(:conflict)

        changeset =
          locked
          |> Ecto.Changeset.cast(Map.take(attrs, ["winner"]), [:winner])
          |> Ecto.Changeset.update_change(:winner, fn value ->
            if is_binary(value), do: String.trim(value), else: value
          end)
          |> Ecto.Changeset.validate_length(:winner, max: 60)
          |> Ecto.Changeset.put_change(:status, target)

        case Repo.update(changeset) do
          {:ok, saved} -> present(saved, user_id)
          {:error, changeset} -> Repo.rollback(changeset)
        end
      end)
      |> case do
        {:ok, payload} ->
          broadcast(tournament, %{payload | joined: false})
          {:ok, payload}

        error ->
          error
      end
    else
      nil -> {:error, :not_found}
      error -> error
    end
  end

  defp status(%{status: "scheduled", starts_at: starts}) do
    if DateTime.compare(starts, DateTime.utc_now()) == :gt, do: "scheduled", else: "live"
  end

  defp status(tournament), do: tournament.status

  defp present(tournament, user_id) do
    %{
      id: tournament.id,
      guildId: tournament.guild_id,
      title: tournament.title,
      startsAt: tournament.starts_at,
      teamsRegistered: count(tournament.id),
      teamsMax: tournament.teams_max,
      prize: tournament.prize,
      status: status(tournament),
      winner: tournament.winner,
      joined: entered?(tournament.id, user_id)
    }
  end

  defp broadcast(tournament, payload) do
    Core.Events.publish("tournament.changed", %{
      guildId: tournament.guild_id,
      tournament: payload
    })
  end

  defp count(tournament_id) do
    Repo.aggregate(from(e in Entry, where: e.tournament_id == ^tournament_id), :count)
  end

  defp entered?(_tournament_id, nil), do: false

  defp entered?(tournament_id, user_id) do
    Repo.exists?(
      from e in Entry, where: e.tournament_id == ^tournament_id and e.user_id == ^user_id
    )
  end
end
