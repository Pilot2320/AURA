defmodule AuraCommon.AccessSession do
  @moduledoc "Durable auth session check. No positive cache: revoked credentials cannot open new access."
  require Logger

  def check(app, claims) do
    if Application.get_env(app, :verify_sessions, true) do
      with user when is_binary(user) <- claims["sub"],
           sid when is_binary(sid) <- claims["sid"],
           {:ok, _} <- Ecto.UUID.cast(user),
           {:ok, _} <- Ecto.UUID.cast(sid) do
        base =
          Application.get_env(app, :session_auth_url) ||
            System.get_env("AUTH_URL", "http://127.0.0.1:4001")

        token = Application.fetch_env!(app, :internal_token)

        case Req.get(String.trim_trailing(base, "/") <> "/internal/sessions/#{sid}/users/#{user}",
               headers: [{"x-internal-token", token}, {"x-forwarded-proto", "https"}],
               retry: false,
               receive_timeout: 2_000,
               connect_options: [timeout: 2_000]
             ) do
          {:ok, %{status: 200, body: %{"active" => true}}} ->
            :ok

          {:ok, %{status: status}} when status in [401, 404] ->
            {:error, :unauthorized}

          error ->
            Logger.error("Auth session service unavailable: #{inspect(status(error))}")
            {:error, :unavailable}
        end
      else
        _ -> {:error, :unauthorized}
      end
    else
      :ok
    end
  end

  defp status({:ok, %{status: status}}), do: status
  defp status({:error, reason}), do: reason
end
