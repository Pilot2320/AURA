defmodule Media.Users do
  require Logger

  def check(id) do
    with {:ok, id} <- Ecto.UUID.cast(id) do
      case Application.get_env(:media, :core_url) do
        nil ->
          :ok

        base ->
          url = String.trim_trailing(base, "/") <> "/internal/users/" <> id

          headers = [
            {"x-internal-token", Application.fetch_env!(:media, :internal_token)},
            {"x-forwarded-proto", "https"}
          ]

          case :hackney.request(:get, url, headers, "", [:with_body, recv_timeout: 3_000]) do
            {:ok, 200, _, _} ->
              :ok

            {:ok, 404, _, _} ->
              {:error, :not_found}

            error ->
              Logger.error("User lookup unavailable at #{url}: #{inspect(error)}")
              {:error, :unavailable}
          end
      end
    else
      _ -> {:error, :not_found}
    end
  end
end
