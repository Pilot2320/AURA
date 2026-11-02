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
        members_online: 0,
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

          {:ok,
           %{
             guild: guild,
             members_total: 1,
             members_online: 0,
             default_channel_id: channel.id
           }}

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
          select: {p, m.role, m.guild_nickname}
        )
        |> Repo.all()

      {:ok, rows}
    end
  end

  def update(guild_id, user_id, attrs) do
    with :ok <- captain?(guild_id, user_id),
         %Guild{} = guild <- Repo.get(Guild, guild_id) do
      guild
      |> Guild.changeset(attrs)
      |> put_picture(user_id, attrs, "icon_file_id", :icon_file_id)
      |> put_picture(user_id, attrs, "banner_file_id", :banner_file_id)
      |> Repo.update()
      |> case do
        {:ok, guild} ->
          row = one(guild)
          Core.Events.publish("guild.updated", %{guildId: guild.id, guild: to_map(row)})
          {:ok, row}

        error ->
          error
      end
    else
      nil -> {:error, :not_found}
      other -> other
    end
  end

  def delete(guild_id, user_id) do
    with :ok <- captain?(guild_id, user_id),
         %Guild{} = guild <- Repo.get(Guild, guild_id) do
      {:ok, _} =
        Core.EconomyDB.transaction(fn ->
          Core.TournamentPrizes.cancel_guild!(guild_id)
          Repo.delete!(guild)
        end)

      Core.Events.publish("guild.deleted", %{guildId: guild_id})
      :ok
    else
      nil -> {:error, :not_found}
      other -> other
    end
  end

  def set_role(guild_id, actor_id, target_id, role) when role in ~w(captain officer member) do
    with :ok <- captain?(guild_id, actor_id) do
      case Repo.get_by(Membership, guild_id: guild_id, user_id: target_id) do
        nil ->
          {:error, :not_found}

        %Membership{role: "captain"} when role != "captain" ->
          {:error, :captain_must_transfer}

        %Membership{} = target ->
          if role == "captain" and target.user_id != actor_id do
            transfer(guild_id, actor_id, target)
          else
            save_role(target, role)
          end
      end
    end
  end

  def set_role(_guild_id, _actor_id, _target_id, _role), do: {:error, role_changeset()}

  def set_nickname(guild_id, user_id, nickname) do
    case Repo.get_by(Membership, guild_id: guild_id, user_id: user_id) do
      nil ->
        {:error, :not_found}

      membership ->
        case normalize_nick(nickname) do
          {:ok, nick} ->
            membership =
              membership |> Ecto.Changeset.change(%{guild_nickname: nick}) |> Repo.update!()

            {:ok, member_tuple(membership)}

          :error ->
            {:error, nick_changeset()}
        end
    end
  end

  def remove_member(guild_id, actor_id, target_id) do
    actor = Repo.get_by(Membership, guild_id: guild_id, user_id: actor_id)
    target = Repo.get_by(Membership, guild_id: guild_id, user_id: target_id)

    cond do
      is_nil(actor) or is_nil(target) -> {:error, :not_found}
      target.role == "captain" -> {:error, :captain_must_transfer}
      actor.role == "captain" -> drop_member(target)
      actor.role == "officer" and target.role == "member" -> drop_member(target)
      true -> {:error, :forbidden}
    end
  end

  def leave(guild_id, user_id) do
    case Repo.get_by(Membership, guild_id: guild_id, user_id: user_id) do
      nil -> {:error, :not_found}
      %Membership{role: "captain"} -> {:error, :captain_must_transfer}
      %Membership{} = membership -> drop_member(membership)
    end
  end

  def member?(_guild_id, nil), do: {:error, :not_found}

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

  def manage?(guild_id, user_id) do
    case Repo.get_by(Membership, guild_id: guild_id, user_id: user_id) do
      %Membership{role: role} when role in ["captain", "officer"] -> :ok
      %Membership{} -> {:error, :forbidden}
      nil -> {:error, :not_found}
    end
  end

  def list_totals(guild_id) do
    %{
      total: Map.get(member_counts([guild_id]), guild_id, 0),
      default_channel_id: Map.get(default_channels([guild_id]), guild_id)
    }
  end

  def to_map(%{guild: g, members_total: total, default_channel_id: channel_id} = row) do
    %{
      id: g.id,
      name: g.name,
      short: g.short,
      kind: g.kind,
      membersTotal: total,
      membersOnline: Map.get(row, :members_online, 0),
      defaultChannelId: channel_id
    }
    |> put_opt(:scene, g.scene)
    |> put_opt(:iconUrl, Core.MediaFiles.url(g.icon_file_id))
    |> put_opt(:bannerUrl, Core.MediaFiles.url(g.banner_file_id))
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

  defp one(%Guild{} = guild) do
    %{
      guild: guild,
      members_total: Map.get(member_counts([guild.id]), guild.id, 0),
      members_online: 0,
      default_channel_id: Map.get(default_channels([guild.id]), guild.id)
    }
  end

  defp save_role(membership, role) do
    membership = membership |> Ecto.Changeset.change(%{role: role}) |> Repo.update!()
    publish_role(membership)
    {:ok, member_tuple(membership)}
  end

  @doc "Капитанство — участнику без проверки прав: аккаунт капитана удаляет модератор (Core.Admin)"
  def hand_over(guild_id, captain_id, %Membership{} = target),
    do: transfer(guild_id, captain_id, target)

  defp transfer(guild_id, actor_id, target) do
    Repo.transaction(fn ->
      actor = Repo.get_by!(Membership, guild_id: guild_id, user_id: actor_id)
      actor |> Ecto.Changeset.change(%{role: "officer"}) |> Repo.update!()
      target |> Ecto.Changeset.change(%{role: "captain"}) |> Repo.update!()

      Repo.get!(Guild, guild_id)
      |> Ecto.Changeset.change(%{owner_id: target.user_id})
      |> Repo.update!()

      :ok
    end)
    |> case do
      {:ok, :ok} ->
        publish_role(%Membership{guild_id: guild_id, user_id: actor_id, role: "officer"})
        publish_role(%Membership{guild_id: guild_id, user_id: target.user_id, role: "captain"})
        {:ok, member_tuple(Repo.get_by!(Membership, guild_id: guild_id, user_id: target.user_id))}

      {:error, reason} ->
        {:error, reason}
    end
  end

  defp publish_role(membership) do
    Core.Events.publish("guild.member_updated", %{
      guildId: membership.guild_id,
      userId: membership.user_id,
      role: membership.role
    })
  end

  defp drop_member(membership) do
    Repo.delete!(membership)

    Core.Events.publish("guild.member_left", %{
      guildId: membership.guild_id,
      userId: membership.user_id
    })

    :ok
  end

  defp member_tuple(%Membership{} = membership) do
    {Repo.get!(Core.Accounts.Profile, membership.user_id), membership.role,
     membership.guild_nickname}
  end

  defp normalize_nick(nil), do: {:ok, nil}

  defp normalize_nick(value) when is_binary(value) do
    case String.trim(value) do
      "" ->
        {:ok, nil}

      nick when byte_size(nick) > 0 ->
        if String.length(nick) > 24, do: :error, else: {:ok, nick}
    end
  end

  defp normalize_nick(_), do: :error

  defp put_picture(changeset, user_id, attrs, key, field) do
    camel = AuraCommon.Params.camel_key(key)

    cond do
      Map.has_key?(attrs, key) ->
        apply_picture_change(changeset, user_id, attrs[key], field)

      Map.has_key?(attrs, camel) ->
        apply_picture_change(changeset, user_id, attrs[camel], field)

      true ->
        changeset
    end
  end

  defp apply_picture_change(changeset, _user_id, val, field) when val in [nil, ""] do
    Ecto.Changeset.put_change(changeset, field, nil)
  end

  defp apply_picture_change(changeset, user_id, val, field) do
    case Core.MediaFiles.check(user_id, val) do
      {:ok, file_id} ->
        Ecto.Changeset.put_change(changeset, field, file_id)

      {:error, :forbidden_file} ->
        Ecto.Changeset.add_error(changeset, field, "Это не ваш файл")

      {:error, :not_image} ->
        Ecto.Changeset.add_error(changeset, field, "Нужна картинка")

      {:error, :too_big} ->
        Ecto.Changeset.add_error(changeset, field, "Картинка больше 8 МБ")

      {:error, :missing} ->
        Ecto.Changeset.add_error(changeset, field, "Файл не найден")

      {:error, :unavailable} ->
        Ecto.Changeset.add_error(changeset, field, "Сервис медиа временно недоступен",
          validation: :service_unavailable
        )

      {:error, _} ->
        Ecto.Changeset.add_error(changeset, field, "Некорректный файл")
    end
  end

  defp put_opt(map, _key, nil), do: map
  defp put_opt(map, key, value), do: Map.put(map, key, value)

  defp role_changeset do
    %Membership{}
    |> Ecto.Changeset.change()
    |> Ecto.Changeset.add_error(:role, "officer, member или captain")
  end

  defp nick_changeset do
    %Membership{}
    |> Ecto.Changeset.change()
    |> Ecto.Changeset.add_error(:guild_nickname, "Не длиннее 24 символов")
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
