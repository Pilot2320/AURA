defmodule Messaging.StreamChats do
  alias Messaging.Directory.Channel
  alias Messaging.Repo

  def ensure(id, host_id) do
    with {:ok, _} <- Ecto.UUID.cast(id), {:ok, _} <- Ecto.UUID.cast(host_id) do
      %Channel{id: id, kind: "stream", stream_host_id: host_id}
      |> Ecto.Changeset.change()
      |> Repo.insert(on_conflict: :nothing, conflict_target: :id)

      case Repo.get(Channel, id) do
        %Channel{kind: "stream", stream_host_id: ^host_id} -> {:ok, %{id: id}}
        _ -> {:error, :conflict}
      end
    else
      _ -> {:error, :not_found}
    end
  end
end
