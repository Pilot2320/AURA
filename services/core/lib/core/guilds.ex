defmodule Core.Guilds do
  import Ecto.Query
  alias Core.Channels.Channel
  alias Core.Guilds.{Guild, Membership}
  alias Core.Repo

  def list(user_id) do
    guilds =
      from(g in Guild,
        join: m in Membership,
        on: m.guild_id == g.id and m.user_id == ^user_id,
        order_by: [asc: g.inserted_at]
      )
      |> Repo.all()

    totals = member_counts(Enum.map(guilds, & &1.id))
    defaults = default_channels(Enum.map(guilds, & &1.id))

    Enum.map(guilds, fn g ->
      %{
        guild: g,
        members_total: Map.get(totals, g.id, 0),
        default_channel_id: Map.get(defaults, g.id)
      }
    end)
  end

  def create(user_id, attrs) do
    changeset = Guild.changeset(%Guild{}, attrs)

    if changeset.valid? do
      Repo.transaction(fn ->
        guild =
          changeset
          |> Ecto.Changeset.put_change(:owner_id, user_id)
          |> Repo.insert!()

        %Membership{}
        |> Ecto.Changeset.change(%{guild_id: guild.id, user_id: user_id, role: "captain"})
        |> Repo.insert!()

        channel =
          %Channel{}
          |> Ecto.Changeset.change(%{guild_id: guild.id, name: "общий", kind: "text"})
          |> Repo.insert!()

        {guild, channel}
      end)
      |> case do
        {:ok, {guild, channel}} ->
          Core.Events.publish("guild.created", %{guildId: guild.id, ownerId: user_id})

          Core.Events.publish("guild.member_joined", %{
            guildId: guild.id,
            userId: user_id,
            role: "captain"
          })

          Core.Events.publish("channel.created", %{
            channelId: channel.id,
            guildId: guild.id,
            kind: channel.kind
          })

          {:ok, %{guild: guild, members_total: 1, default_channel_id: channel.id}}

        {:error, reason} ->
          {:error, reason}
      end
    else
      {:error, changeset}
    end
  end

  def members(guild_id, user_id) do
    with :ok <- member?(guild_id, user_id) do
      rows =
        from(m in Membership,
          join: p in Core.Accounts.Profile,
          on: p.id == m.user_id,
          where: m.guild_id == ^guild_id,
          select: {p, m.role}
        )
        |> Repo.all()

      {:ok, rows}
    end
  end

  def member?(guild_id, user_id) do
    if Repo.get_by(Membership, guild_id: guild_id, user_id: user_id),
      do: :ok,
      else: {:error, :not_found}
  end

  def captain?(guild_id, user_id) do
    case Repo.get_by(Membership, guild_id: guild_id, user_id: user_id) do
      %Membership{role: "captain"} -> :ok
      %Membership{} -> {:error, :forbidden}
      nil -> {:error, :not_found}
    end
  end

  def join(guild_id, user_id) do
    case Repo.get_by(Membership, guild_id: guild_id, user_id: user_id) do
      %Membership{} ->
        {:error, :conflict}

      nil ->
        %Membership{}
        |> Ecto.Changeset.change(%{guild_id: guild_id, user_id: user_id, role: "member"})
        |> Repo.insert!()

        Core.Events.publish("guild.member_joined", %{
          guildId: guild_id,
          userId: user_id,
          role: "member"
        })

        :ok
    end
  end

  defp member_counts([]), do: %{}

  defp member_counts(ids) do
    from(m in Membership,
      where: m.guild_id in ^ids,
      group_by: m.guild_id,
      select: {m.guild_id, count(m.id)}
    )
    |> Repo.all()
    |> Map.new()
  end

  defp default_channels([]), do: %{}

  defp default_channels(ids) do
    from(c in Channel,
      where: c.guild_id in ^ids and c.kind == "text",
      distinct: c.guild_id,
      order_by: [asc: c.guild_id, asc: c.inserted_at],
      select: {c.guild_id, c.id}
    )
    |> Repo.all()
    |> Map.new()
  end
end
