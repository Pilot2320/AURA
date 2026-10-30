defmodule MediaWeb.LivekitAccessController do
  use MediaWeb, :controller
  action_fallback MediaWeb.FallbackController

  def show(conn, params) do
    token =
      params["access_token"] ||
        case get_req_header(conn, "authorization") do
          ["Bearer " <> raw] -> raw
          _ -> nil
        end

    case Media.Admission.token(token) do
      :ok ->
        send_resp(conn, 200, "")

      {:error, :unavailable} ->
        AuraCommon.Error.send(conn, 503, "service_unavailable", "Временно недоступно")

      _ ->
        AuraCommon.Error.send(conn, 401, "unauthorized", "Нет доступа")
    end
  end
end
