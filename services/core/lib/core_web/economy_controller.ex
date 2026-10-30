defmodule CoreWeb.EconomyController do
  use CoreWeb, :controller
  action_fallback CoreWeb.FallbackController
  def wallet(conn, _), do: reply(conn, Core.Economy.wallet(user(conn)))

  def history(conn, params),
    do: json(conn, %{entries: Core.Economy.history(user(conn), params["before"])})

  def referrals(conn, _), do: reply(conn, Core.Economy.referrals(user(conn)))

  def gift(conn, params),
    do:
      reply(
        conn,
        Core.Economy.gift(user(conn), params["recipient_id"], params["amount"], key(conn))
      )

  def claim(conn, %{"id" => id} = params),
    do: reply(conn, Core.Economy.claim(user(conn), id, key(conn), params["day"]))

  def rename(conn, params),
    do: reply(conn, Core.PaidNickname.rename(user(conn), params["nickname"], key(conn)))

  defp reply(conn, {:ok, value}), do: json(conn, value)
  defp reply(_, error), do: error
  defp user(conn), do: conn.assigns.current_user_id
  defp key(conn), do: List.first(get_req_header(conn, "idempotency-key"))
end
