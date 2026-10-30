defmodule MessagingWeb.UserSocket do
  use Phoenix.Socket

  channel "channel:*", MessagingWeb.ChatChannel
  channel "guild:*", MessagingWeb.GuildChannel
  channel "user:*", MessagingWeb.UserChannel
  channel "streams", MessagingWeb.StreamsChannel

  @impl true
  def connect(%{"token" => token}, socket, _connect_info) do
    case Messaging.Auth.verify(token) do
      {:ok, %{user_id: user_id, session_id: sid, expires_at: exp}} ->
        if AuraCommon.Banned.banned?(user_id),
          do: :error,
          else: begin_session(socket, user_id, sid, exp)

      _ ->
        :error
    end
  end

  def connect(_params, _socket, _connect_info), do: :error

  @impl true
  def id(socket), do: "session_socket:#{socket.assigns.session_id}"

  defp begin_session(socket, user, sid, exp) when is_binary(sid) and is_integer(exp) do
    :ok = Messaging.SocketSessions.watch(socket.transport_pid || self(), user, sid, exp)
    {:ok, socket |> assign(:user_id, user) |> assign(:session_id, sid)}
  end

  defp begin_session(_, _, _, _), do: :error
end

defmodule MessagingWeb.ChatChannel do
  use MessagingWeb, :channel

  @impl true
  def join("channel:" <> channel_id, _params, socket) do
    if Messaging.Membership.can_read?(socket.assigns.user_id, channel_id),
      do: {:ok, assign(socket, :channel_id, channel_id)},
      else: {:error, %{reason: "forbidden"}}
  end

  @impl true
  def handle_in("typing:" <> action, _payload, socket) when action in ["started", "stopped"] do
    broadcast_from!(socket, "typing:" <> action, %{
      channelId: socket.assigns.channel_id,
      userId: socket.assigns.user_id
    })

    {:noreply, socket}
  end

  def handle_in(_event, _payload, socket), do: {:noreply, socket}
end

defmodule MessagingWeb.UserChannel do
  use MessagingWeb, :channel

  @impl true
  def join("user:" <> user_id, _params, socket) do
    if user_id == socket.assigns.user_id do
      send(self(), :after_join)
      {:ok, socket}
    else
      {:error, %{reason: "forbidden"}}
    end
  end

  @impl true
  def handle_info(:after_join, socket) do
    user_id = socket.assigns.user_id

    {:ok, _} =
      MessagingWeb.Presence.track(socket, user_id, %{presence: "online", activity: nil})

    for peer_id <- Messaging.Peers.ids(user_id) do
      case MessagingWeb.Presence.list("user:" <> peer_id) do
        %{^peer_id => %{metas: [meta | _]}} ->
          push(socket, "presence:changed", %{
            userId: peer_id,
            presence: meta.presence,
            activity: meta[:activity]
          })

        _ ->
          :ok
      end
    end

    {:noreply, socket}
  end

  @impl true
  def handle_in(_event, _payload, socket), do: {:noreply, socket}
end

defmodule MessagingWeb.Presence do
  use Phoenix.Presence, otp_app: :messaging, pubsub_server: Messaging.PubSub

  @impl true
  def init(_opts), do: {:ok, %{}}

  @impl true
  def handle_metas(topic, %{joins: joins, leaves: leaves}, presences, state) do
    for {user_id, %{metas: [meta | _]}} <- joins do
      notify(topic, user_id, meta.presence, meta[:activity])
    end

    for {user_id, _} <- leaves, not Map.has_key?(presences, user_id) do
      notify(topic, user_id, "offline", nil)
    end

    {:ok, state}
  end

  defp notify("user:" <> _ = topic, user_id, presence, activity) do
    payload = %{userId: user_id, presence: presence, activity: activity}
    MessagingWeb.Endpoint.broadcast!(topic, "presence:changed", payload)

    for peer_id <- Messaging.Peers.ids(user_id), peer_id != user_id do
      MessagingWeb.Endpoint.broadcast!("user:" <> peer_id, "presence:changed", payload)
    end
  end

  defp notify(topic, user_id, presence, activity) do
    MessagingWeb.Endpoint.broadcast!(topic, "presence:changed", %{
      userId: user_id,
      presence: presence,
      activity: activity
    })
  end

  @doc "Кто из клана сейчас в сети: открыт клан или личный топик user:<id>."
  def guild_online_ids(guild_id) do
    import Ecto.Query

    on_guild = list("guild:" <> guild_id) |> Map.keys()

    members =
      from(m in Messaging.Directory.GuildMember,
        where: m.guild_id == ^guild_id,
        select: m.user_id
      )
      |> Messaging.Repo.all()

    on_user =
      Enum.filter(members, fn user_id ->
        case get_by_key("user:" <> user_id, user_id) do
          %{metas: [_ | _]} -> true
          _ -> false
        end
      end)

    Enum.uniq(on_guild ++ on_user)
  end
end

defmodule MessagingWeb.GuildChannel do
  use MessagingWeb, :channel

  @impl true
  def join("guild:" <> guild_id, _params, socket) do
    if member?(socket.assigns.user_id, guild_id) do
      send(self(), :after_join)
      {:ok, assign(socket, :guild_id, guild_id)}
    else
      {:error, %{reason: "forbidden"}}
    end
  end

  @impl true
  def handle_info(:after_join, socket) do
    {:ok, _} =
      MessagingWeb.Presence.track(socket, socket.assigns.user_id, %{
        presence: "online",
        activity: nil
      })

    for {user_id, %{metas: [meta | _]}} <- MessagingWeb.Presence.list(socket) do
      push(socket, "presence:changed", %{
        userId: user_id,
        presence: meta.presence,
        activity: meta[:activity]
      })
    end

    {:noreply, socket}
  end

  @impl true
  def handle_in(_event, _payload, socket), do: {:noreply, socket}

  defp member?(user_id, guild_id) do
    Messaging.Membership.guild_role(user_id, guild_id) != nil
  end
end
