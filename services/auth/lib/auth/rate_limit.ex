defmodule Auth.RateLimit do
  use GenServer
  def start_link(opts), do: GenServer.start_link(__MODULE__, opts, name: __MODULE__)

  def allow?(key, limit, window_ms),
    do: GenServer.call(__MODULE__, {:allow, key, limit, window_ms})

  # Monitored leases bound Argon2 concurrency even if a request crashes.
  def password_work(fun) do
    case GenServer.call(__MODULE__, :acquire) do
      {:ok, ref} ->
        try do
          fun.()
        after
          GenServer.call(__MODULE__, {:release, ref})
        end

      :busy ->
        {:error, :rate_limited}
    end
  end

  @impl true
  def init(_) do
    Process.send_after(self(), :clean, 60_000)
    {:ok, %{buckets: %{}, workers: %{}}}
  end

  @impl true
  def handle_call({:allow, key, limit, window}, _, state) do
    now = System.monotonic_time(:millisecond)

    buckets = state.buckets

    {count, expires} = Map.get(buckets, key, {0, now + window})
    {count, expires} = if expires <= now, do: {0, now + window}, else: {count, expires}
    allowed = count < limit and (Map.has_key?(buckets, key) or map_size(buckets) < 10_000)
    buckets = if allowed, do: Map.put(buckets, key, {count + 1, expires}), else: buckets
    {:reply, allowed, %{state | buckets: buckets}}
  end

  def handle_call(:acquire, {pid, _}, state) do
    if map_size(state.workers) < Application.get_env(:auth, :password_parallelism, 4) do
      ref = Process.monitor(pid)
      {:reply, {:ok, ref}, put_in(state.workers[ref], pid)}
    else
      {:reply, :busy, state}
    end
  end

  def handle_call({:release, ref}, _, state) do
    Process.demonitor(ref, [:flush])
    {:reply, :ok, %{state | workers: Map.delete(state.workers, ref)}}
  end

  @impl true
  def handle_info({:DOWN, ref, :process, _, _}, state),
    do: {:noreply, %{state | workers: Map.delete(state.workers, ref)}}

  def handle_info(:clean, state) do
    Process.send_after(self(), :clean, 60_000)
    {:noreply, %{state | buckets: clean(state.buckets, System.monotonic_time(:millisecond))}}
  end

  defp clean(buckets, now), do: Map.reject(buckets, fn {_, {_, expires}} -> expires <= now end)
end
