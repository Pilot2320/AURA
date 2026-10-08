defmodule CoreWeb.UserJSON do
  def index(%{users: users}), do: Enum.map(users, &data/1)
  def show(%{profile: profile}), do: data(profile)
  def member(%{profile: profile, role: role}), do: data(profile, %{role: role})

  def data(profile, extra \\ %{}) do
    AuraCommon.Identity.user(profile.id, profile.nickname, extra)
  end
end

defmodule CoreWeb.GuildJSON do
  def index(%{guilds: guilds}), do: Enum.map(guilds, &data/1)
  def show(%{guild: row}), do: data(row)

  def data(%{guild: g, members_total: total, default_channel_id: channel_id}) do
    %{
      id: g.id,
      name: g.name,
      short: g.short,
      kind: g.kind,
      membersTotal: total,
      membersOnline: 0,
      defaultChannelId: channel_id
    }
  end
end

defmodule CoreWeb.ChannelJSON do
  def index(%{channels: channels}), do: Enum.map(channels, &data/1)
  def show(%{channel: channel}), do: data(channel)

  def data(c) do
    %{id: c.id, guildId: c.guild_id, name: c.name, topic: c.topic, kind: c.kind}
  end
end

defmodule CoreWeb.RelationshipJSON do
  def index(%{relationships: list}), do: Enum.map(list, &data/1)
  def show(%{relationship: rel}), do: data(rel)

  def data(rel) do
    %{userId: rel.user_id, status: rel.status, since: rel.since}
  end
end
