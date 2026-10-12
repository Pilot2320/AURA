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

    with :ok <- Core.Guilds.manage?(guild_id, user_id) do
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

  def update(guild_id, channel_id, user_id, attrs) do
    with :ok <- Core.Guilds.manage?(guild_id, user_id),
         %Channel{} = channel <- Repo.get_by(Channel, id: channel_id, guild_id: guild_id) do
      channel
      |> Channel.update_changeset(attrs)
      |> Repo.update()
    else
      nil -> {:error, :not_found}
      other -> other
    end
  end

  def delete(guild_id, channel_id, user_id) do
    with :ok <- Core.Guilds.manage?(guild_id, user_id),
         %Channel{} = channel <- Repo.get_by(Channel, id: channel_id, guild_id: guild_id) do
      if channel.kind == "text" and text_count(guild_id) <= 1 do
        {:error, :last_channel}
      else
        Repo.delete!(channel)

        Core.Events.publish("channel.deleted", %{
          channelId: channel.id,
          guildId: guild_id,
          kind: channel.kind
        })

        :ok
      end
    else
      nil -> {:error, :not_found}
      other -> other
    end
  end

  defp text_count(guild_id) do
    Repo.aggregate(
      from(c in Channel, where: c.guild_id == ^guild_id and c.kind == "text"),
      :count
    )
  end
end
