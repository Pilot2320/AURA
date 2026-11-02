defmodule CoreWeb.PetProjectController do
  use CoreWeb, :controller
  action_fallback CoreWeb.FallbackController

  def show(conn, %{"id" => id}), do: reply(conn, Core.PetProjects.read(user(conn), id))

  def save(conn, %{"id" => id} = attrs),
    do: reply(conn, Core.PetProjects.save(user(conn), id, Map.delete(attrs, "id"), key(conn)))

  def publish(conn, %{"id" => id} = attrs),
    do: reply(conn, Core.PetProjects.publish(user(conn), id, Map.delete(attrs, "id"), key(conn)))

  def resource(conn, %{"id" => id, "kind" => kind}) when kind in ["project", "portrait"] do
    with {:ok, value} <- Core.PetProjects.resource(id, kind) do
      conn =
        conn
        |> put_resp_header("cache-control", "public, max-age=31536000, immutable")
        |> put_resp_header("x-content-type-options", "nosniff")

      if kind == "project",
        do: json(conn, value),
        else: conn |> put_resp_content_type("image/png") |> send_resp(200, value)
    end
  end

  def resource(_, _), do: {:error, :not_found}
  defp reply(conn, {:ok, value}), do: json(conn, value)
  defp reply(_, error), do: error
  defp user(conn), do: conn.assigns.current_user_id
  defp key(conn), do: List.first(get_req_header(conn, "idempotency-key"))
end
