defmodule AuthWeb.HealthController do
  use AuthWeb, :controller

  def show(conn, _), do: json(conn, %{status: "ok"})
end
