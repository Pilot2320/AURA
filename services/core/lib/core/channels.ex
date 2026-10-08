defmodule Core.Channels do
  import Ecto.Query
  alias Core.Channels.Channel
  alias Core.Repo

  def list(guild_id, user_id) do
    with :ok <- Core.Guilds.member?(guild_id, user_id) do
      channels =
        Channel
        |> where([c], c.guild_id == ^guild_id)
        |> order_by([c], asc: c.inserted_at)
        |> Repo.all()

      {:ok, channels}
    end
  end

  def create(guild_id, user_id, attrs) do
    attrs = Map.put_new(attrs, "kind", "text")

    with :ok <- Core.Guilds.captain?(guild_id, user_id) do
      %Channel{guild_id: guild_id}
      |> Channel.changeset(attrs)
      |> Repo.insert()
      |> case do
        {:ok, channel} ->
          Core.Events.publish("channel.created", %{
            channelId: channel.id,
            guildId: guild_id,
            kind: channel.kind
          })

          {:ok, channel}

        error ->
          error
      end
    end
  end
end
