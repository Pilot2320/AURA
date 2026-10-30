defmodule AuthWeb.SessionAccessController do
  use AuthWeb, :controller

  def show(conn, %{"user_id" => user, "id" => session}) do
    if Auth.Sessions.active?(user, session),
      do: json(conn, %{active: true}),
      else: AuraCommon.Error.send(conn, 401, "unauthorized", "Сессия завершена")
  end
end
