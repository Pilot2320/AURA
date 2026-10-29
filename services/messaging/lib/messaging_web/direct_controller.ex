defmodule MessagingWeb.DirectController do
  use MessagingWeb, :controller

  action_fallback MessagingWeb.FallbackController

  def index(conn, _) do
    render(conn, :index, dms: Messaging.Chat.list_dms(conn.assigns.current_user_id))
  end

  def create(conn, %{"user_id" => other}) do
    case Messaging.Chat.open_dm(conn.assigns.current_user_id, other) do
      {:ok, dm} ->
        json(conn, MessagingWeb.DirectJSON.data(dm))

      {:error, :not_related} ->
        AuraCommon.Error.send(conn, 403, "not_related", "Сначала добавьте игрока в друзья")

      other ->
        other
    end
  end

  def create(_conn, _), do: {:error, :not_found}
end
