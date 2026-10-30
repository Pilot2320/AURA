defmodule Core.TournamentPrizes do
  import Core.EconomyDB

  def prepare(user, attrs) do
    amount = Map.get(attrs, "auron_prize", 0)
    sponsored = Map.get(attrs, "prize_sponsored", false)

    cond do
      not is_integer(amount) or amount not in 0..1_000_000 or not is_boolean(sponsored) ->
        {:error, :invalid_economy_request}

      sponsored and not Core.ShopPermissions.allowed?(user) ->
        {:error, :forbidden}

      amount > 0 ->
        Core.Economy.ensure(user)

      true ->
        {:ok, :none}
    end
  end

  def reserve!(tournament, user, attrs) do
    amount = Map.get(attrs, "auron_prize", 0)
    sponsored = Map.get(attrs, "prize_sponsored", false)

    if amount > 0 and sponsored do
      query(
        "INSERT INTO shop_audit(actor_id,action,target,after) VALUES($1,'tournament_sponsored',$2,$3)",
        [uuid(user), tournament.id, %{"auronPrize" => amount, "tournamentId" => tournament.id}]
      )
    end

    if amount > 0 and not sponsored,
      do: Core.Economy.change!(user, -amount, "tournament_reserve", tournament.id)

    tournament
    |> Ecto.Changeset.change(%{creator_id: user, auron_prize: amount, prize_sponsored: sponsored})
    |> Core.Repo.update!()
  end

  def settle!(tournament, target, attrs) do
    if tournament.auron_prize > 0 do
      if target == "cancelled" do
        refund!(tournament)
        nil
      else
        winner = attrs["winner_user_id"]
        check!(is_binary(winner) and match?({:ok, _}, Ecto.UUID.cast(winner)), :winner_required)

        entry =
          one("SELECT id FROM tournament_entries WHERE tournament_id=$1 AND user_id=$2", [
            uuid(tournament.id),
            uuid(winner)
          ])

        check!(entry != nil, :winner_not_entered)
        Core.Economy.change!(winner, tournament.auron_prize, "tournament_prize", tournament.id)
        winner
      end
    end
  end

  def refund!(tournament) do
    if tournament.auron_prize > 0 and not tournament.prize_sponsored,
      do:
        Core.Economy.change!(
          tournament.creator_id,
          tournament.auron_prize,
          "tournament_refund",
          tournament.id
        )
  end

  def deletable?(user) do
    if one(
         "SELECT id FROM tournaments WHERE creator_id=$1 AND auron_prize>0 AND status NOT IN ('finished','cancelled') LIMIT 1",
         [uuid(user)]
       ),
       do: {:error, :active_tournament_prize},
       else: :ok
  end

  def cancel_guild!(guild) do
    import Ecto.Query

    for tournament <-
          Core.Repo.all(
            from t in Core.Tournaments.Tournament,
              where: t.guild_id == ^guild and t.status not in ["finished", "cancelled"],
              lock: "FOR UPDATE"
          ),
        do: refund!(tournament)
  end
end
