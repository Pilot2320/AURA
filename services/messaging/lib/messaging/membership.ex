defmodule Messaging.Membership do
  alias Messaging.Directory.{Channel, GuildMember}
  alias Messaging.Repo

  def can_read?(user_id, channel_id), do: can?(user_id, channel_id)
  def can_write?(user_id, channel_id), do: can?(user_id, channel_id)

  def guild_role(user_id, guild_id) do
    case Repo.get_by(GuildMember, guild_id: guild_id, user_id: user_id) do
      nil -> reconcile_member_role(guild_id, user_id)
      member -> member.role
    end
  end

  def role(user_id, channel_id) do
    channel = Repo.get(Channel, channel_id) || reconcile_channel(channel_id)

    case channel do
      %{kind: "stream", stream_host_id: host} when is_binary(host) ->
        if host == user_id, do: "captain", else: "member"

      %{kind: "dm"} ->
        if dm_member?(user_id, channel_id), do: "member", else: nil

      %{guild_id: guild_id} ->
        case Repo.get_by(GuildMember, guild_id: guild_id, user_id: user_id) do
          nil ->
            reconcile_member_role(guild_id, user_id)

          member ->
            member.role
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

  defp reconcile_channel(channel_id) do
    case Application.get_env(:messaging, :core_url) do
      url when is_binary(url) and url != "" ->
        token =
          Application.fetch_env!(:messaging, :internal_token)
          |> String.trim()
          |> String.trim("\"")

        endpoint = String.trim_trailing(url, "/") <> "/internal/channels/#{channel_id}"

        case Req.get(endpoint,
               headers: [{"x-internal-token", token}, {"x-forwarded-proto", "https"}],
               receive_timeout: 2_000
             ) do
          {:ok, %{status: 200, body: %{"id" => id, "guildId" => guild_id, "kind" => kind}}} ->
            %Channel{}
            |> Ecto.Changeset.change(%{id: id, guild_id: guild_id, kind: kind})
            |> Repo.insert(on_conflict: :nothing, conflict_target: :id)

            Repo.get(Channel, channel_id)

          _ ->
            nil
        end

      _ ->
        nil
    end
  rescue
    _ -> nil
  end

  defp reconcile_member_role(guild_id, user_id) do
    case Application.get_env(:messaging, :core_url) do
      url when is_binary(url) and url != "" ->
        token =
          Application.fetch_env!(:messaging, :internal_token)
          |> String.trim()
          |> String.trim("\"")

        endpoint =
          String.trim_trailing(url, "/") <> "/internal/guilds/#{guild_id}/members/#{user_id}"

        case Req.get(endpoint,
               headers: [{"x-internal-token", token}, {"x-forwarded-proto", "https"}],
               receive_timeout: 2_000
             ) do
          {:ok, %{status: 200, body: %{"role" => role}}} ->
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

            role

          _ ->
            nil
        end

      _ ->
        nil
    end
  rescue
    _ -> nil
  end
end
