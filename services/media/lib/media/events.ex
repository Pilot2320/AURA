defmodule Media.Events do
  alias Media.Files

  def publish_uploaded(file), do: publish("file.uploaded", Files.public(file))

  def publish(type, data) do
    if Application.get_env(:media, :start_nats, true) do
      AuraCommon.Nats.publish(:gnat, type, data)
    else
      :ok
    end
  end
end

defmodule Media.Events.Bootstrap do
  use GenServer

  def start_link(_), do: GenServer.start_link(__MODULE__, nil, name: __MODULE__)

  @impl true
  def init(_) do
    send(self(), :setup)
    {:ok, 0}
  end

  @impl true
  def handle_info(:setup, tries) do
    case Process.whereis(:gnat) do
      nil when tries < 30 ->
        Process.send_after(self(), :setup, 500)
        {:noreply, tries + 1}

      nil ->
        {:noreply, tries}

      _pid ->
        AuraCommon.Nats.ensure_stream(:gnat)
        {:noreply, tries}
    end
  end
end
