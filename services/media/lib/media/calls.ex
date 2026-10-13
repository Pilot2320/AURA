defmodule Media.Calls do
  @moduledoc "Кому в личке слать входящий звонок и отбой."

  def plan(_peers, _before_ids, _after_ids, _channel_id, guild_id) when not is_nil(guild_id),
    do: []

  def plan(peers, before_ids, after_ids, channel_id, _guild_id) do
    cond do
      peers == [] ->
        []

      before_ids == [] and after_ids != [] ->
        caller = List.first(after_ids)

        for peer <- peers, peer != caller do
          {:ringing, peer, channel_id, caller}
        end

      after_ids == [] ->
        for peer <- peers, do: {:ended, peer, channel_id}

      true ->
        []
    end
  end

  def publish(events) do
    Enum.each(events, fn
      {:ringing, peer, channel_id, caller} ->
        Media.Events.publish("call.ringing", %{
          "userId" => peer,
          "channelId" => channel_id,
          "callerId" => caller
        })

      {:ended, peer, channel_id} ->
        Media.Events.publish("call.ended", %{
          "userId" => peer,
          "channelId" => channel_id
        })
    end)
  end
end
