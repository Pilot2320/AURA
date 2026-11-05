defmodule Messaging.RateLimit do
  use GenServer
  def start_link(opts), do: GenServer.start_link(__MODULE__, opts, name: __MODULE__)
  def allow?(key, limit, window), do: GenServer.call(__MODULE__, {:allow, key, limit, window})
  @impl true
  def init(_) do
    Process.send_after(self(), :clean, 60_000)
    {:ok, %{}}
  end

  @impl true
  def handle_call({:allow, key, limit, window}, _, state) do
    now = System.monotonic_time(:millisecond)
    {count, expires} = Map.get(state, key, {0, now + window})
    {count, expires} = if expires <= now, do: {0, now + window}, else: {count, expires}
    allowed = count < limit and (Map.has_key?(state, key) or map_size(state) < 10_000)
    state = if allowed, do: Map.put(state, key, {count + 1, expires}), else: state
    {:reply, allowed, state}
  end

  @impl true
  def handle_info(:clean, state) do
    Process.send_after(self(), :clean, 60_000)
    {:noreply, clean(state, System.monotonic_time(:millisecond))}
  end

  defp clean(state, now), do: Map.reject(state, fn {_, {_, expires}} -> expires <= now end)
end
