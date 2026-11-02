defmodule Core.EconomyWorker do
  use GenServer
  require Logger
  def start_link(opts), do: GenServer.start_link(__MODULE__, opts, name: __MODULE__)
  @impl true
  def init(_) do
    Process.send_after(self(), :settle, 30_000)
    {:ok, nil}
  end

  @impl true
  def handle_info(:settle, state) do
    try do
      Core.Economy.settle_referrals()
    rescue
      error -> Logger.error("Referral settlement deferred: #{Exception.message(error)}")
    end

    Process.send_after(self(), :settle, 60_000)
    {:noreply, state}
  end
end
