defmodule CoreWeb.UserJSON do
  def index(%{users: users}), do: Enum.map(users, &data/1)
  def show(%{profile: profile}), do: data(profile)

  def member({profile, role, nickname}) do
    extra = %{role: role}

    extra =
      if is_binary(nickname) and nickname != "" do
        Map.put(extra, :guildNickname, nickname)
      else
        extra
      end

    data(profile, extra)
  end

  def member(%{profile: profile, role: role}), do: data(profile, %{role: role})

  def brief(profile) do
    profile
    |> data()
    |> Map.take([:id, :nickname, :initials, :color, :avatarUrl])
    |> drop_blank(:avatarUrl)
  end

  defp drop_blank(map, key) do
    if is_nil(map[key]), do: Map.delete(map, key), else: map
  end

  def data(profile, extra \\ %{}) do
    extra =
      extra
      |> put_color(profile)
      |> put_team(profile)
      |> put_opt(:bio, profile.bio)
      |> put_opt(:look, Core.ProfileLook.present(profile.look))
      |> put_opt(:avatarUrl, Core.MediaFiles.url(profile.avatar_file_id))
      |> put_opt(:bannerUrl, Core.MediaFiles.url(profile.banner_file_id))

    AuraCommon.Identity.user(profile.id, profile.nickname, extra)
  end

  defp put_color(extra, %{color: color}) when is_binary(color), do: Map.put(extra, :color, color)
  defp put_color(extra, _), do: extra

  # Роли в команде разработчиков — только у них, остальным поле не отдаём
  defp put_team(extra, profile) do
    case Core.Team.roles(profile.id) do
      [] -> extra
      roles -> Map.put(extra, :team, roles)
    end
  end

  defp put_opt(map, _key, nil), do: map
  defp put_opt(map, key, value), do: Map.put(map, key, value)
end

defmodule CoreWeb.GuildJSON do
  def index(%{guilds: guilds}), do: Enum.map(guilds, &data/1)
  def show(%{guild: row}), do: data(row)

  def data(row), do: Core.Guilds.to_map(row)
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
