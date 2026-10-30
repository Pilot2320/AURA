defmodule Media.SecurityConsumer do
  use Gnat.Jetstream.PullConsumer
  def start_link(_), do: Gnat.Jetstream.PullConsumer.start_link(__MODULE__, nil, name: __MODULE__)
  @impl true
  def init(arg) do
    with :ok <- AuraCommon.Nats.ensure_stream(:gnat),
         :ok <- AuraCommon.Nats.ensure_consumer(:gnat, "media-security") do
      {:ok, nil, connection_name: :gnat, stream_name: "AURA", consumer_name: "media-security"}
    else
      _ ->
        Process.sleep(500)
        init(arg)
    end
  end

  @impl true
  def handle_message(%{body: body}, state) do
    %{"type" => type} = Jason.decode!(body)

    result =
      if type in [
           "session.revoked",
           "user.sessions_revoked",
           "user.banned",
           "user.deleted",
           "guild.member_left",
           "guild.deleted",
           "channel.deleted"
         ],
         do: Media.Security.reconcile(),
         else: :ok

    if result == :ok, do: {:ack, state}, else: {:nack, state}
  end
end
