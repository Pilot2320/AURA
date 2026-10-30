defmodule Core.Events do
  def publish(type, data) do
    if Application.get_env(:core, :start_nats, true) do
      AuraCommon.Nats.publish(:gnat, type, data)
    else
      :ok
    end
  end
end

defmodule Core.Projections do
  def apply("economy.login", %{"userId" => user, "at" => at}) do
    with {:ok, stamp, _} <- DateTime.from_iso8601(at),
         true <- Core.Economy.day(stamp) == Core.Economy.day(),
         {:ok, _} <- Core.Economy.ensure(user),
         {:ok, _} <- Core.Economy.activity(user, "login", "auth", stamp) do
      :ok
    else
      false -> :skip
      error -> error
    end
  end

  def apply("user.registered", data) do
    with :ok <- Core.Accounts.upsert_registered(data) do
      if data["verified"] == true and is_binary(data["registeredAt"]) do
        case Core.EconomyDB.transaction(fn -> Core.Economy.register!(data["userId"], data) end) do
          {:ok, _} -> :ok
          error -> error
        end
      else
        :ok
      end
    end
  end

  def apply("economy.activity", %{
        "userId" => user,
        "action" => action,
        "source" => source,
        "at" => at
      })
      when action in ["message", "voice"] and is_binary(source) do
    with {:ok, stamp, _} <- DateTime.from_iso8601(at),
         true <-
           Core.Economy.day(stamp) == Core.Economy.day() and
             DateTime.diff(stamp, DateTime.utc_now()) <= 60,
         {:ok, _} <- Core.Economy.activity(user, action, source, stamp) do
      :ok
    else
      _ -> :skip
    end
  end

  def apply("user.updated", data), do: Core.Accounts.apply_updated(data)

  # Бан (#41): core не пускает забаненного и с ещё живым токеном доступа (CoreWeb.Plugs.RequireAuth)
  def apply("user.banned", %{"userId" => id} = data) when is_binary(id),
    do: AuraCommon.Banned.put(id, data["until"])

  def apply("user.unbanned", %{"userId" => id}) when is_binary(id),
    do: AuraCommon.Banned.delete(id)

  def apply(_type, _data), do: :skip
end

defmodule Core.Events.Consumer do
  use Gnat.Jetstream.PullConsumer
  require Logger

  def start_link(_), do: Gnat.Jetstream.PullConsumer.start_link(__MODULE__, nil, name: __MODULE__)

  @impl true
  def init(arg) do
    case AuraCommon.Nats.ensure_stream(:gnat) do
      :ok ->
        case AuraCommon.Nats.ensure_consumer(:gnat, "core") do
          :ok -> {:ok, nil, connection_name: :gnat, stream_name: "AURA", consumer_name: "core"}
          _ -> wait(arg)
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

    case Core.Projections.apply(type, data) do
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
