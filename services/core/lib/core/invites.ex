defmodule Core.Invites do
  import Ecto.Query
  alias Core.Invites.Invite
  alias Core.Repo

  @alphabet String.graphemes("ABCDEFGHJKLMNPQRSTUVWXYZ23456789")

  def create(guild_id, user_id) do
    with :ok <- Core.Guilds.captain?(guild_id, user_id) do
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
    with {:ok, invite} <- fetch(code),
         :ok <- Core.Guilds.member?(invite.guild_id, user_id) do
      # membership check above returns not_found for strangers; preview is allowed for any logged-in user
      :ok
    else
      _ -> :ok
    end

    with {:ok, invite} <- fetch(code) do
      guild = Repo.get!(Core.Guilds.Guild, invite.guild_id)
      online = 0
      {:ok, %{guild: guild, members_online: online}}
    end
  end

  def accept(code, user_id) do
    with {:ok, invite} <- fetch(code),
         :ok <- Core.Guilds.join(invite.guild_id, user_id) do
      [row] = Core.Guilds.list(user_id) |> Enum.filter(&(&1.guild.id == invite.guild_id))
      {:ok, row}
    end
  end

  defp fetch(code) do
    now = DateTime.utc_now()

    case Repo.one(from i in Invite, where: i.code == ^code and i.expires_at > ^now) do
      nil -> {:error, :not_found}
      invite -> {:ok, invite}
    end
  end

  defp code do
    1..8 |> Enum.map_join(fn _ -> Enum.random(@alphabet) end)
  end
end
