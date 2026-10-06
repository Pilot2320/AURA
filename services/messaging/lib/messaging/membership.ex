defmodule Messaging.Membership do
  alias Messaging.Directory.{Channel, GuildMember}
  alias Messaging.Repo

  def can_read?(user_id, channel_id), do: can?(user_id, channel_id)
  def can_write?(user_id, channel_id), do: can?(user_id, channel_id)

  def role(user_id, channel_id) do
    case Repo.get(Channel, channel_id) do
      %{kind: "dm"} ->
        if dm_member?(user_id, channel_id), do: "member", else: nil

      %{guild_id: guild_id} ->
        case Repo.get_by(GuildMember, guild_id: guild_id, user_id: user_id) do
          nil -> nil
          member -> member.role
        end

      _ ->
        nil
    end
  end

  defp can?(user_id, channel_id), do: role(user_id, channel_id) != nil

  defp dm_member?(user_id, channel_id) do
    import Ecto.Query

    Messaging.Repo.exists?(
      from d in Messaging.Chat.DirectChannel,
        where: d.channel_id == ^channel_id and (d.user_a == ^user_id or d.user_b == ^user_id)
    )
  end
end
