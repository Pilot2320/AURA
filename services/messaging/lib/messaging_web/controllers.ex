defmodule MessagingWeb.HealthController do
  use MessagingWeb, :controller

  def show(conn, _), do: json(conn, %{status: "ok"})
end

defmodule MessagingWeb.FallbackController do
  use MessagingWeb, :controller

  def call(conn, reason), do: AuraCommon.Error.fallback(conn, reason)
end

defmodule MessagingWeb.MessageController do
  use MessagingWeb, :controller

  action_fallback MessagingWeb.FallbackController

  def index(conn, %{"id" => channel_id} = params) do
    user_id = conn.assigns.current_user_id

    with {:ok, messages, reactions} <- Messaging.Chat.list_messages(channel_id, user_id, params) do
      render(conn, :index, messages: messages, reactions: reactions)
    end
  end

  def create(conn, %{"id" => channel_id} = params) do
    user_id = conn.assigns.current_user_id

    with {:ok, message, reactions} <- Messaging.Chat.create_message(channel_id, user_id, params) do
      payload = MessagingWeb.MessageJSON.show(%{message: message, reactions: reactions})

      if Application.get_env(:messaging, :start_nats, true) do
        AuraCommon.Nats.publish(:gnat, "economy.activity", %{
          userId: user_id,
          action: "message",
          source: message.id,
          at: message.inserted_at
        })
      end

      MessagingWeb.Endpoint.broadcast!("channel:" <> channel_id, "message:created", payload)
      # A newly opened DM may not have joined channel:<id> yet. Deliver to the personal topic too.
      case Messaging.Chat.channel_peers(channel_id) do
        {:ok, %{kind: "dm", userIds: peers}} ->
          for peer <- peers,
              peer != user_id,
              do: MessagingWeb.Endpoint.broadcast!("user:" <> peer, "message:created", payload)

        _ ->
          :ok
      end

      conn |> put_status(201) |> json(payload)
    end
  end

  def update(conn, %{"id" => id} = params) do
    with {:ok, message, reactions} <-
           Messaging.Chat.update_message(id, conn.assigns.current_user_id, params) do
      payload = MessagingWeb.MessageJSON.show(%{message: message, reactions: reactions})

      MessagingWeb.Endpoint.broadcast!(
        "channel:" <> message.channel_id,
        "message:updated",
        payload
      )

      json(conn, payload)
    end
  end

  def delete(conn, %{"id" => id}) do
    with {:ok, %{id: id, channel_id: channel_id}} <-
           Messaging.Chat.delete_message(id, conn.assigns.current_user_id) do
      MessagingWeb.Endpoint.broadcast!("channel:" <> channel_id, "message:deleted", %{
        id: id,
        channelId: channel_id
      })

      send_resp(conn, 204, "")
    end
  end
end

defmodule MessagingWeb.ReadController do
  use MessagingWeb, :controller

  action_fallback MessagingWeb.FallbackController

  def update(conn, %{"id" => channel_id, "message_id" => message_id}) do
    with {:ok, _, _} <-
           Messaging.Chat.mark_read(channel_id, conn.assigns.current_user_id, message_id) do
      send_resp(conn, 204, "")
    end
  end

  def update(_conn, _), do: {:error, :not_found}

  def unread(conn, _) do
    json(
      conn,
      Messaging.Chat.unread_summary(conn.assigns.current_user_id, conn.assigns.claims[:nickname])
    )
  end
end

defmodule MessagingWeb.AccessController do
  use MessagingWeb, :controller

  def channel(conn, %{"id" => channel_id, "user_id" => user_id}) do
    case Messaging.Chat.channel_access(channel_id, user_id) do
      {:ok, access} ->
        json(conn, access)

      {:error, :forbidden} ->
        AuraCommon.Error.send(conn, 403, "forbidden", "Нет доступа к каналу")
    end
  end

  def guild(conn, %{"id" => guild_id, "user_id" => user_id}) do
    if Messaging.Chat.guild_member?(guild_id, user_id) do
      send_resp(conn, 204, "")
    else
      AuraCommon.Error.send(conn, 403, "forbidden", "Нет доступа к клану")
    end
  end

  def peers(conn, %{"id" => channel_id}) do
    case Messaging.Chat.channel_peers(channel_id) do
      {:ok, payload} -> json(conn, payload)
      {:error, :not_found} -> AuraCommon.Error.send(conn, 404, "not_found", "Канал не найден")
    end
  end

  def dms(conn, %{"id" => user_id}) do
    json(conn, %{
      channelIds: Messaging.Chat.dm_channel_ids(user_id),
      peerIds: Messaging.Peers.dm_partners(user_id)
    })
  end

  def online(conn, %{"id" => guild_id}) do
    ids = MessagingWeb.Presence.guild_online_ids(guild_id)
    json(conn, %{userIds: ids, count: length(ids)})
  end
end

defmodule MessagingWeb.ReactionController do
  use MessagingWeb, :controller

  action_fallback MessagingWeb.FallbackController

  def create(conn, %{"id" => id, "key" => key}) do
    with {:ok, message, reactions} <-
           Messaging.Chat.add_reaction(id, conn.assigns.current_user_id, key) do
      broadcast(conn, message, reactions, key, true)
    end
  end

  def delete(conn, %{"id" => id, "key" => key}) do
    with {:ok, message, reactions} <-
           Messaging.Chat.remove_reaction(id, conn.assigns.current_user_id, key) do
      broadcast(conn, message, reactions, key, false)
    end
  end

  defp broadcast(conn, message, reactions, key, reacted) do
    payload = MessagingWeb.MessageJSON.show(%{message: message, reactions: reactions})
    group = Enum.find(reactions[message.id] || [], &(&1.key == key)) || %{count: 0}

    MessagingWeb.Endpoint.broadcast!("channel:" <> message.channel_id, "reaction:changed", %{
      messageId: message.id,
      channelId: message.channel_id,
      key: key,
      count: group.count,
      userId: conn.assigns.current_user_id,
      reacted: reacted
    })

    json(conn, payload)
  end
end
