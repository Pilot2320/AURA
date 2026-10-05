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
      MessagingWeb.Endpoint.broadcast!("channel:" <> channel_id, "message:created", payload)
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
