defmodule Media.Security do
  use GenServer
  require Logger
  def start_link(opts), do: GenServer.start_link(__MODULE__, opts, name: __MODULE__)
  @impl true
  def init(_) do
    Process.send_after(self(), :check, 30_000)
    {:ok, nil}
  end

  @impl true
  def handle_info(:check, state) do
    reconcile()
    Process.send_after(self(), :check, 30_000)
    {:noreply, state}
  end

  def reconcile do
    with {:ok, result} <- Media.LiveKitAdmin.rooms() do
      Enum.reduce_while(result["rooms"] || [], :ok, fn room, _ ->
        result =
          if String.starts_with?(room["name"], ["voice-", "stream-"]),
            do: check_room(room["name"]),
            else: :ok

        case result do
          :ok -> {:cont, :ok}
          error -> {:halt, error}
        end
      end)
    end
  rescue
    error ->
      Logger.error("Media security check failed: #{Exception.message(error)}")
      {:error, :unavailable}
  end

  defp check_room(room) do
    with {:ok, result} <- Media.LiveKitAdmin.participants(room) do
      Enum.reduce_while(result["participants"] || [], :ok, fn participant, _ ->
        identity = participant["identity"]

        if Media.Admission.allowed(identity, room) == :ok do
          {:cont, :ok}
        else
          case Media.LiveKitAdmin.remove(room, identity) do
            {:ok, _} -> {:cont, :ok}
            error -> {:halt, error}
          end
        end
      end)
    end
  end
end
