defmodule Auth.Events do
  @moduledoc false
  def publish_login(user),
    do: publish("economy.login", %{userId: user.id, at: DateTime.utc_now()})

  def publish_session_revoked(user_id, id),
    do: publish("session.revoked", %{userId: user_id, sessionId: id})

  def publish_registered(user) do
    publish("user.registered", %{
      userId: user.id,
      email: user.email,
      registeredAt: user.inserted_at,
      verified: not is_nil(user.email_verified_at),
      referralCode: user.referral_code,
      nickname: user.nickname
    })
  end

  @doc "Сессии игрока отозваны (выйти на всех устройствах, смена пароля) — messaging закроет его открытые сокеты"
  def publish_sessions_revoked(user_id) do
    publish("user.sessions_revoked", %{userId: user_id})
  end

  @doc "Бан (#41): core и messaging перестают пускать игрока даже с ещё живым токеном доступа (AuraCommon.Banned)"
  def publish_banned(user) do
    publish("user.banned", %{
      userId: user.id,
      until: user.banned_until && DateTime.to_iso8601(user.banned_until)
    })
  end

  def publish_unbanned(user_id), do: publish("user.unbanned", %{userId: user_id})

  def publish_updated(user) do
    publish("user.updated", %{
      userId: user.id,
      email: user.email,
      nickname: user.nickname
    })
  end

  defp publish(type, data) do
    if Application.get_env(:auth, :start_nats, true) do
      AuraCommon.Nats.publish(:gnat, type, data)
    else
      :ok
    end
  end
end

defmodule Auth.Events.Consumer do
  use Gnat.Jetstream.PullConsumer
  require Logger

  def start_link(_), do: Gnat.Jetstream.PullConsumer.start_link(__MODULE__, nil, name: __MODULE__)

  @impl true
  def init(arg) do
    case AuraCommon.Nats.ensure_stream(:gnat) do
      :ok ->
        case AuraCommon.Nats.ensure_consumer(:gnat, "auth") do
          :ok -> {:ok, nil, connection_name: :gnat, stream_name: "AURA", consumer_name: "auth"}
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

    result =
      case type do
        "user.updated" -> Auth.Accounts.apply_nickname(data["userId"], data["nickname"])
        "user.deleted" -> Auth.Accounts.delete_user(data["userId"])
        _ -> :skip
      end

    case result do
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
