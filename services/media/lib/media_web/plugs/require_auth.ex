defmodule MediaWeb.Plugs.RequireAuth do
  import Plug.Conn

  def init(opts), do: opts

  def call(conn, _opts) do
    with ["Bearer " <> token] <- get_req_header(conn, "authorization"),
         {:ok, %{user_id: user_id} = claims} <- Media.Auth.verify(token),
         false <- AuraCommon.Banned.banned?(user_id) do
      Logger.metadata(user_id: user_id)
      conn |> assign(:current_user_id, user_id) |> assign(:claims, claims)
    else
      {:error, :unavailable} ->
        conn |> AuraCommon.Error.fallback({:error, :unavailable}) |> halt()

      _ ->
        conn
        |> put_status(401)
        |> Phoenix.Controller.json(%{
          error: %{code: "unauthorized", message: "Нужно войти заново"}
        })
        |> halt()
    end
  end
end
