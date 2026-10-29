defmodule Messaging.Projections do
  alias Messaging.Directory.{Channel, GuildMember}
  alias Messaging.Repo

  def apply("user.updated", %{"userId" => id, "nickname" => nickname}) when is_binary(nickname) do
    __MODULE__.apply("user.registered", %{"userId" => id, "nickname" => nickname})
  end

  def apply("user.deleted", %{"userId" => user_id}) do
    import Ecto.Query

    from(m in GuildMember, where: m.user_id == ^user_id) |> Repo.delete_all()
    disconnect_user(user_id)
    :ok
  end

  def apply("guild.deleted", %{"guildId" => guild_id}) do
    import Ecto.Query

    from(c in Channel, where: c.guild_id == ^guild_id) |> Repo.delete_all()
    from(m in GuildMember, where: m.guild_id == ^guild_id) |> Repo.delete_all()
    :ok
  end

  def apply("guild.member_updated", data), do: __MODULE__.apply("guild.member_joined", data)

  def apply("guild.updated", %{"guildId" => guild_id, "guild" => guild})
      when is_binary(guild_id) do
    MessagingWeb.Endpoint.broadcast!("guild:" <> guild_id, "guild:updated", guild)
    :ok
  end

  def apply("tournament.changed", %{"guildId" => guild_id, "tournament" => tournament})
      when is_binary(guild_id) do
    MessagingWeb.Endpoint.broadcast!("guild:" <> guild_id, "tournament:changed", tournament)
    :ok
  end

  def apply("call.ringing", %{
        "userId" => user_id,
        "channelId" => channel_id,
        "callerId" => caller_id
      })
      when is_binary(user_id) do
    MessagingWeb.Endpoint.broadcast!("user:" <> user_id, "call:ringing", %{
      channelId: channel_id,
      callerId: caller_id
    })

    :ok
  end

  def apply("call.ended", %{"userId" => user_id, "channelId" => channel_id})
      when is_binary(user_id) do
    MessagingWeb.Endpoint.broadcast!("user:" <> user_id, "call:ended", %{channelId: channel_id})
    :ok
  end

  def apply("user.registered", %{"userId" => id, "nickname" => nickname}) do
    now = DateTime.utc_now() |> DateTime.truncate(:microsecond)

    Repo.insert_all(
      "users",
      [%{id: Ecto.UUID.dump!(id), nickname: nickname, inserted_at: now, updated_at: now}],
      on_conflict: {:replace, [:nickname, :updated_at]},
      conflict_target: :id
    )

    :ok
  end

  def apply("guild.member_joined", %{"guildId" => guild_id, "userId" => user_id, "role" => role}) do
    now = DateTime.utc_now() |> DateTime.truncate(:microsecond)

    Repo.insert_all(
      "guild_members",
      [
        %{
          guild_id: Ecto.UUID.dump!(guild_id),
          user_id: Ecto.UUID.dump!(user_id),
          role: role,
          inserted_at: now
        }
      ],
      on_conflict: {:replace, [:role]},
      conflict_target: [:guild_id, :user_id]
    )

    :ok
  end

  def apply("guild.member_left", %{"guildId" => guild_id, "userId" => user_id}) do
    import Ecto.Query

    from(m in GuildMember, where: m.guild_id == ^guild_id and m.user_id == ^user_id)
    |> Repo.delete_all()

    # Права на топики клана проверяются только при подписке: без этого исключённый (или вышедший) продолжал бы
    # получать сообщения клана в реальном времени до перезагрузки страницы
    disconnect_user(user_id)
    :ok
  end

  def apply("channel.created", %{"channelId" => id, "guildId" => guild_id, "kind" => kind}) do
    %Channel{}
    |> Ecto.Changeset.change(%{id: id, guild_id: guild_id, kind: kind})
    |> Repo.insert(on_conflict: :nothing, conflict_target: :id)

    :ok
  end

  def apply("channel.deleted", %{"channelId" => id}) do
    if channel = Repo.get(Channel, id), do: Repo.delete(channel)
    :ok
  end

  def apply("file.uploaded", data), do: Messaging.Files.upsert(data)

  def apply("voice.changed", %{"guildId" => guild_id, "room" => room}) when is_binary(guild_id) do
    MessagingWeb.Endpoint.broadcast!("guild:" <> guild_id, "voice:changed", room)
    :ok
  end

  def apply("stream.changed", %{"guildId" => guild_id, "stream" => stream})
      when is_binary(guild_id) do
    MessagingWeb.Endpoint.broadcast!("guild:" <> guild_id, "stream:changed", stream)
    :ok
  end

  # «Выйти на всех устройствах» и смена пароля (auth): открытые сокеты других устройств закрываются.
  # Переподключиться они смогут лишь до истечения токена доступа (15 мин) — продлить его без refresh-сессии нельзя
  def apply("user.sessions_revoked", %{"userId" => user_id}) when is_binary(user_id) do
    disconnect_user(user_id)
    :ok
  end

  # Бан (#41): сокеты закрываются, и переподключиться с ещё живым токеном нельзя (MessagingWeb.UserSocket.connect)
  def apply("user.banned", %{"userId" => user_id} = data) when is_binary(user_id) do
    AuraCommon.Banned.put(user_id, data["until"])
    disconnect_user(user_id)
    :ok
  end

  def apply("user.unbanned", %{"userId" => user_id}) when is_binary(user_id) do
    AuraCommon.Banned.delete(user_id)
    :ok
  end

  def apply(_type, _data), do: :skip

  # Закрывает все сокеты игрока (socket id — "user_socket:<id>", см. MessagingWeb.UserSocket.id/1). Фронт переподключается
  # сам, и при повторной подписке на топики права проверяются заново
  defp disconnect_user(user_id) when is_binary(user_id) do
    MessagingWeb.Endpoint.broadcast("user_socket:" <> user_id, "disconnect", %{})
  end

  defp disconnect_user(_), do: :ok
end
