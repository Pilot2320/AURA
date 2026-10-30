defmodule Core.Invites do
  import Ecto.Query
  alias Core.Invites.Invite
  alias Core.Repo

  @alphabet "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

  def create(guild_id, user_id) do
    with :ok <- Core.Guilds.manage?(guild_id, user_id) do
      invite =
        %Invite{}
        |> Ecto.Changeset.change(%{
          guild_id: guild_id,
          created_by: user_id,
          code: code(),
          expires_at:
            DateTime.utc_now() |> DateTime.add(7, :day) |> DateTime.truncate(:microsecond)
        })
        |> Repo.insert!()

      {:ok, invite}
    end
  end

  def preview(code, user_id) do
    with {:ok, invite} <- fetch(code) do
      guild = Repo.get!(Core.Guilds.Guild, invite.guild_id)

      channels =
        from(c in Core.Channels.Channel,
          where: c.guild_id == ^invite.guild_id and c.kind == "text",
          order_by: [asc: c.inserted_at],
          select: c.name
        )
        |> Repo.all()

      already_member = match?(:ok, Core.Guilds.member?(invite.guild_id, user_id))
      online_ids = Core.PresenceClient.online_ids(invite.guild_id)
      totals = Core.Guilds.list_totals(invite.guild_id)

      {:ok,
       %{
         guild: %{
           guild: guild,
           members_total: totals.total,
           members_online: length(online_ids),
           default_channel_id: totals.default_channel_id
         },
         inviter: Repo.get(Core.Accounts.Profile, invite.created_by),
         online: online_profiles(online_ids),
         channels: channels,
         already_member: already_member
       }}
    end
  end

  def list(guild_id, user_id) do
    with :ok <- Core.Guilds.manage?(guild_id, user_id) do
      now = DateTime.utc_now()

      invites =
        from(i in Invite,
          where: i.guild_id == ^guild_id and i.expires_at > ^now,
          order_by: [desc: i.inserted_at]
        )
        |> Repo.all()

      {:ok, invites}
    end
  end

  def revoke(code, user_id) do
    case Repo.get_by(Invite, code: code) do
      nil ->
        {:error, :not_found}

      invite ->
        with :ok <- Core.Guilds.manage?(invite.guild_id, user_id) do
          Repo.delete!(invite)
          :ok
        end
    end
  end

  def accept(code, user_id) do
    with {:ok, invite} <- fetch(code) do
      case Core.Guilds.join(invite.guild_id, user_id) do
        :ok ->
          from(i in Invite, where: i.id == ^invite.id) |> Repo.update_all(inc: [uses: 1])
          {:ok, guild_for(user_id, invite.guild_id)}

        {:error, :conflict} ->
          {:ok, guild_for(user_id, invite.guild_id)}
      end
    end
  end

  defp online_profiles(ids) do
    ids = Enum.take(ids, 5)

    if ids == [] do
      []
    else
      from(p in Core.Accounts.Profile, where: p.id in ^ids) |> Repo.all()
    end
  end

  defp guild_for(user_id, guild_id) do
    Enum.find(Core.Guilds.list(user_id), &(&1.guild.id == guild_id))
  end

  defp fetch(code) do
    now = DateTime.utc_now()

    case Repo.one(from i in Invite, where: i.code == ^code and i.expires_at > ^now) do
      nil -> {:error, :invite_not_found}
      invite -> {:ok, invite}
    end
  end

  defp code do
    # Rejection sampling avoids modulo bias if the alphabet changes.
    size = byte_size(@alphabet)
    ceiling = 256 - rem(256, size)

    Stream.repeatedly(fn -> :crypto.strong_rand_bytes(1) |> :binary.first() end)
    |> Stream.filter(&(&1 < ceiling))
    |> Stream.take(12)
    |> Enum.map_join(&binary_part(@alphabet, rem(&1, size), 1))
  end
end
