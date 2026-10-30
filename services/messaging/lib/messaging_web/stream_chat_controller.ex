defmodule MessagingWeb.StreamChatController do
  use MessagingWeb, :controller
  action_fallback MessagingWeb.FallbackController

  def create(conn, %{"id" => id, "host_id" => host}) do
    with {:ok, chat} <- Messaging.StreamChats.ensure(id, host), do: json(conn, chat)
  end
end
