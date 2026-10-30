defmodule Messaging.SocketSessions do
  use GenServer
  def start_link(opts), do: GenServer.start_link(__MODULE__, opts, name: __MODULE__)
  def watch(pid, user, sid, exp), do: GenServer.call(__MODULE__, {:watch, pid, user, sid, exp})
  def revoke(sid), do: GenServer.cast(__MODULE__, {:revoke, :sid, sid})
  def revoke_user(user), do: GenServer.cast(__MODULE__, {:revoke, :user, user})
  @impl true
  def init(_), do: {:ok, %{}}
  @impl true
  def handle_call({:watch, pid, user, sid, exp}, _, state) do
    ref = Process.monitor(pid)
    delay = max(1, min(30_000, (exp - System.system_time(:second)) * 1000))
    timer = Process.send_after(self(), {:check, ref}, delay)

    expiry_timer =
      Process.send_after(
        self(),
        {:expire, ref},
        max(1, (exp - System.system_time(:second)) * 1000)
      )

    {:reply, :ok,
     Map.put(state, ref, %{
       pid: pid,
       user: user,
       sid: sid,
       exp: exp,
       timer: timer,
       expiry_timer: expiry_timer
     })}
  end

  @impl true
  def handle_cast({:revoke, key, value}, state) do
    for {_, entry} <- state, Map.fetch!(entry, key) == value, do: close(entry)
    {:noreply, state}
  end

  @impl true
  def handle_info({:DOWN, ref, :process, _, _}, state) do
    case Map.pop(state, ref) do
      {nil, state} ->
        {:noreply, state}

      {entry, state} ->
        Process.cancel_timer(entry.timer)
        Process.cancel_timer(entry.expiry_timer)
        {:noreply, state}
    end
  end

  def handle_info({:check, ref}, state) do
    case Map.fetch(state, ref) do
      :error ->
        {:noreply, state}

      {:ok, entry} ->
        # The server timer is authoritative even when the client never refreshes or logs out.
        if entry.exp <= System.system_time(:second) do
          close(entry)
          {:noreply, state}
        else
          server = self()

          Task.Supervisor.start_child(Messaging.SessionChecks, fn ->
            result =
              AuraCommon.AccessSession.check(:messaging, %{
                "sub" => entry.user,
                "sid" => entry.sid
              })

            send(server, {:checked, ref, result})
          end)

          {:noreply, state}
        end
    end
  end

  def handle_info({:expire, ref}, state) do
    if entry = state[ref], do: close(entry)
    {:noreply, state}
  end

  def handle_info({:checked, ref, result}, state) do
    case state[ref] do
      nil ->
        {:noreply, state}

      entry ->
        if result != :ok or entry.exp <= System.system_time(:second) do
          close(entry)
          {:noreply, state}
        else
          timer = Process.send_after(self(), {:check, ref}, 30_000)
          {:noreply, put_in(state, [ref, :timer], timer)}
        end
    end
  end

  defp close(entry),
    do: MessagingWeb.Endpoint.broadcast("session_socket:" <> entry.sid, "disconnect", %{})
end
