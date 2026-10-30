defmodule Media.StreamChat do
  require Logger

  def ensure(id, user_id) do
    case Application.get_env(:media, :messaging_url) do
      nil ->
        {:ok, id}

      base ->
        url = String.trim_trailing(base, "/") <> "/internal/stream-channels"

        headers = [
          {"x-internal-token", Application.fetch_env!(:media, :internal_token)},
          {"content-type", "application/json"},
          {"x-forwarded-proto", "https"}
        ]

        body = Jason.encode!(%{id: id, hostId: user_id})

        case :hackney.request(:post, url, headers, body, [:with_body, recv_timeout: 3_000]) do
          {:ok, 200, _, _} ->
            {:ok, id}

          error ->
            Logger.error("Stream chat unavailable at #{url}: #{inspect(error)}")
            {:error, :unavailable}
        end
    end
  end
end
