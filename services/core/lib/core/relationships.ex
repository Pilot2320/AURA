defmodule Core.Relationships do
  import Ecto.Query
  alias Core.Relationships.Relationship
  alias Core.Repo

  def list(user_id) do
    from(r in Relationship, where: r.requester_id == ^user_id or r.addressee_id == ^user_id)
    |> Repo.all()
    |> Enum.map(fn rel ->
      cond do
        rel.status == "accepted" ->
          %{user_id: other(rel, user_id), status: "friend", since: rel.updated_at}

        rel.requester_id == user_id ->
          %{user_id: rel.addressee_id, status: "outgoing", since: rel.inserted_at}

        true ->
          %{user_id: rel.requester_id, status: "incoming", since: rel.inserted_at}
      end
    end)
  end

  def request(user_id, nickname) do
    case Core.Accounts.get_by_nickname(nickname || "") do
      nil ->
        {:error, :not_found}

      %{id: ^user_id} ->
        {:error,
         %Core.Accounts.Profile{}
         |> Ecto.Changeset.change(%{})
         |> Ecto.Changeset.add_error(:nickname, "Нельзя добавить себя")}

      other ->
        if exists?(user_id, other.id) do
          {:error, :already_exists}
        else
          rel =
            %Relationship{}
            |> Ecto.Changeset.change(%{
              requester_id: user_id,
              addressee_id: other.id,
              status: "pending"
            })
            |> Repo.insert!()

          notify(user_id, other.id, "outgoing", "incoming")
          {:ok, %{user_id: other.id, status: "outgoing", since: rel.inserted_at}}
        end
    end
  end

  def accept(user_id, other_id) do
    case Repo.get_by(Relationship,
           requester_id: other_id,
           addressee_id: user_id,
           status: "pending"
         ) do
      nil ->
        {:error, :not_found}

      rel ->
        rel = rel |> Ecto.Changeset.change(%{status: "accepted"}) |> Repo.update!()
        notify(user_id, other_id, "friend", "friend")
        Core.Economy.activity(user_id, "friend", other_id)
        {:ok, %{user_id: other_id, status: "friend", since: rel.updated_at}}
    end
  end

  def remove(user_id, other_id) do
    {count, _} =
      from(r in Relationship,
        where:
          (r.requester_id == ^user_id and r.addressee_id == ^other_id) or
            (r.requester_id == ^other_id and r.addressee_id == ^user_id)
      )
      |> Repo.delete_all()

    if count > 0 do
      notify(user_id, other_id, nil, nil)
      :ok
    else
      {:error, :not_found}
    end
  end

  def friend_ids(user_id) do
    list(user_id)
    |> Enum.filter(&(&1.status == "friend"))
    |> Enum.map(& &1.user_id)
  end

  defp exists?(a, b) do
    Repo.exists?(
      from r in Relationship,
        where:
          (r.requester_id == ^a and r.addressee_id == ^b) or
            (r.requester_id == ^b and r.addressee_id == ^a)
    )
  end

  defp other(rel, user_id) do
    if rel.requester_id == user_id, do: rel.addressee_id, else: rel.requester_id
  end

  defp notify(a, b, status_a, status_b) do
    Core.Events.publish("relationship.changed", %{userId: a, otherId: b, status: status_a})
    Core.Events.publish("relationship.changed", %{userId: b, otherId: a, status: status_b})
  end
end
