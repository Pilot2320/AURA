defmodule Messaging.Events.Consumer do
  use Gnat.Jetstream.PullConsumer
  require Logger

  def start_link(_), do: Gnat.Jetstream.PullConsumer.start_link(__MODULE__, nil, name: __MODULE__)

  @impl true
  def init(arg) do
    case AuraCommon.Nats.ensure_stream(:gnat) do
      :ok ->
        case AuraCommon.Nats.ensure_consumer(:gnat, "messaging") do
          :ok ->
            {:ok, nil, connection_name: :gnat, stream_name: "AURA", consumer_name: "messaging"}

          _ ->
            wait(arg)
        end

      _ ->
        wait(arg)
    end
  end

  defp wait(arg) do
    Process.sleep(500)
    init(arg)
  end

  @impl true
  def handle_message(%{body: body}, state) do
    %{"type" => type, "data" => data} = Jason.decode!(body)

    case Messaging.Projections.apply(type, data) do
      :ok ->
        {:ack, state}

      :skip ->
        {:ack, state}

      {:error, reason} ->
        Logger.error("Событие #{type} не обработано: #{inspect(reason)}")
        {:nack, state}
    end
  end
end
