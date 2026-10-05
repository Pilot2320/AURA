defmodule MessagingWeb.DirectController do
  use MessagingWeb, :controller

  action_fallback MessagingWeb.FallbackController

  def index(conn, _) do
    render(conn, :index, dms: Messaging.Chat.list_dms(conn.assigns.current_user_id))
  end

  def create(conn, %{"user_id" => other}) do
    with {:ok, dm} <- Messaging.Chat.open_dm(conn.assigns.current_user_id, other) do
      json(conn, MessagingWeb.DirectJSON.data(dm))
    end
  end

  def create(_conn, _), do: {:error, :not_found}
end
