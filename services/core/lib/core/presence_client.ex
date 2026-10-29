defmodule Core.PresenceClient do
  @moduledoc "Кто сейчас в голосе клана — знает только messaging."

  def online_ids(guild_id) do
    case messaging_url() do
      nil ->
        []

      url ->
        token = Application.fetch_env!(:core, :internal_token)
        endpoint = String.trim_trailing(url, "/") <> "/internal/guilds/#{guild_id}/online"
        headers = [{"x-internal-token", token}, {"x-forwarded-proto", "https"}]

        case :hackney.request(:get, endpoint, headers, "", [:with_body, recv_timeout: 2_000]) do
          {:ok, 200, _, body} ->
            case Jason.decode(body) do
              {:ok, %{"userIds" => ids}} when is_list(ids) -> ids
              _ -> []
            end

          _ ->
            []
        end
    end
  end

  @doc "Собеседники игрока по личкам — их знает только messaging; недоступен — пусто"
  def dm_peer_ids(user_id) do
    case messaging_url() do
      nil ->
        []

      url ->
        token = Application.fetch_env!(:core, :internal_token)
        endpoint = String.trim_trailing(url, "/") <> "/internal/users/#{user_id}/dms"
        headers = [{"x-internal-token", token}, {"x-forwarded-proto", "https"}]

        case :hackney.request(:get, endpoint, headers, "", [:with_body, recv_timeout: 2_000]) do
          {:ok, 200, _, body} ->
            case Jason.decode(body) do
              {:ok, %{"peerIds" => ids}} when is_list(ids) -> Enum.filter(ids, &is_binary/1)
              _ -> []
            end

          _ ->
            []
        end
    end
  end

  defp messaging_url do
    case Application.get_env(:core, :messaging_url) do
      value when is_binary(value) and value != "" -> value
      _ -> nil
    end
  end
end
