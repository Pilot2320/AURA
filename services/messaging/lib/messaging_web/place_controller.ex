defmodule MessagingWeb.PlaceController do
  use MessagingWeb, :controller
  action_fallback MessagingWeb.FallbackController

  def index(conn, %{"chat_id" => id}) do
    with {:ok, places} <- Messaging.Places.list(id, conn.assigns.current_user_id),
         do: json(conn, places)
  end

  def create(conn, %{"chat_id" => id} = attrs) do
    with {:ok, place} <- Messaging.Places.create(id, conn.assigns.current_user_id, attrs),
         do: conn |> put_status(201) |> json(place)
  end

  def update(conn, %{"id" => id} = attrs) do
    with {:ok, place} <- Messaging.Places.update(id, conn.assigns.current_user_id, attrs),
         do: json(conn, place)
  end

  def delete(conn, %{"id" => id}) do
    with :ok <- Messaging.Places.delete(id, conn.assigns.current_user_id),
         do: send_resp(conn, 204, "")
  end
end
