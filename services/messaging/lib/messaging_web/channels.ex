defmodule MessagingWeb.UserSocket do
  use Phoenix.Socket

  channel "channel:*", MessagingWeb.ChatChannel
  channel "guild:*", MessagingWeb.GuildChannel
  channel "user:*", MessagingWeb.UserChannel

  @impl true
  def connect(%{"token" => token}, socket, _connect_info) do
    case Messaging.Auth.verify(token) do
      {:ok, %{user_id: user_id}} -> {:ok, assign(socket, :user_id, user_id)}
      _ -> :error
    end
  end

  def connect(_params, _socket, _connect_info), do: :error

  @impl true
  def id(socket), do: "user_socket:#{socket.assigns.user_id}"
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
    if user_id == socket.assigns.user_id,
      do: {:ok, socket},
      else: {:error, %{reason: "forbidden"}}
  end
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

  defp notify(topic, user_id, presence, activity) do
    MessagingWeb.Endpoint.broadcast!(topic, "presence:changed", %{
      userId: user_id,
      presence: presence,
      activity: activity
    })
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
    Messaging.Repo.get_by(Messaging.Directory.GuildMember, guild_id: guild_id, user_id: user_id) !=
      nil
  end
end
