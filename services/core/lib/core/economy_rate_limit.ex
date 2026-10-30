defmodule Core.EconomyRateLimit do
  use GenServer
  def start_link(opts), do: GenServer.start_link(__MODULE__, opts, name: __MODULE__)
  @impl true
  def init(_) do
    :ets.new(__MODULE__, [:named_table, :public, :set, write_concurrency: true])
    Process.send_after(self(), :clean, 60000)
    {:ok, nil}
  end

  def allow?(user, kind) do
    minute = div(System.monotonic_time(:second), 60)
    key = {user, kind, minute}

    :ets.update_counter(__MODULE__, key, {2, 1}, {key, 0}) <=
      if(kind == :write, do: 60, else: 300)
  end

  @impl true
  def handle_info(:clean, state) do
    before_minute = div(System.monotonic_time(:second), 60) - 1

    :ets.select_delete(__MODULE__, [{{{:_, :_, :"$1"}, :_}, [{:<, :"$1", before_minute}], [true]}])

    Process.send_after(self(), :clean, 60000)
    {:noreply, state}
  end
end
