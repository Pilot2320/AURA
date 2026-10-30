defmodule Media.UploadWatchdog do
  use GenServer
  require Logger
  def start_link(opts), do: GenServer.start_link(__MODULE__, opts, name: __MODULE__)
  def watch(pid, id), do: GenServer.call(__MODULE__, {:watch, pid, id})
  def finish(id), do: GenServer.call(__MODULE__, {:finish, id})
  @impl true
  def init(_) do
    # HTTP upload processes cannot survive an application restart.
    import Ecto.Query
    expired = DateTime.add(DateTime.utc_now(), -130, :second)

    Media.Repo.delete_all(
      from r in "upload_reservations", where: r.state == "reserved" and r.inserted_at < ^expired
    )

    {:ok, %{}}
  end

  @impl true
  def handle_call({:watch, pid, id}, _, state) do
    ref = Process.monitor(pid)

    timer =
      Process.send_after(
        self(),
        {:timeout, ref},
        Application.get_env(:media, :upload_timeout_ms, 120_000)
      )

    {:reply, :ok, Map.put(state, ref, %{pid: pid, id: id, timer: timer})}
  end

  def handle_call({:finish, id}, _, state) do
    case Enum.find(state, fn {_, v} -> v.id == id end) do
      nil ->
        {:reply, :ok, state}

      {ref, entry} ->
        Process.cancel_timer(entry.timer)
        Process.demonitor(ref, [:flush])
        {:reply, :ok, Map.delete(state, ref)}
    end
  end

  @impl true
  def handle_info({:timeout, ref}, state) do
    if entry = state[ref], do: Process.exit(entry.pid, :shutdown)
    {:noreply, state}
  end

  def handle_info({:DOWN, ref, :process, _, _}, state) do
    case Map.pop(state, ref) do
      {nil, state} ->
        {:noreply, state}

      {entry, state} ->
        Process.cancel_timer(entry.timer)

        try do
          Media.UploadBudget.release(entry.id)
        rescue
          error ->
            Logger.warning("Upload reservation cleanup deferred: #{Exception.message(error)}")
        end

        {:noreply, state}
    end
  end
end
