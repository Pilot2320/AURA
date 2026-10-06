defmodule Auth.Events do
  @moduledoc false

  def publish_registered(user) do
    if Application.get_env(:auth, :start_nats, true) do
      AuraCommon.Nats.publish(:gnat, "user.registered", %{
        userId: user.id,
        email: user.email,
        nickname: user.nickname
      })
    else
      :ok
    end
  end
end

defmodule Auth.Events.Bootstrap do
  @moduledoc "Создаёт поток AURA, когда NATS поднялся."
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
