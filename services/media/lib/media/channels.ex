defmodule Media.Channels do
  @moduledoc """
  Проверка, что пользователь состоит в канале или клане.
  Спрашивает messaging по внутреннему токену. В тестах адрес не задан — пропускаем.
  """

  def authorize(user_id, channel_id) do
    cond do
      not uuid?(channel_id) ->
        {:error, invalid(:channel_id, "Некорректный канал")}

      url() == nil ->
        {:ok, %{guild_id: nil, kind: "voice"}}

      true ->
        remote(url() <> "/internal/channels/#{channel_id}/access/#{user_id}")
    end
  end

  def peers(channel_id) do
    case get_json("/internal/channels/#{channel_id}/peers") do
      {:ok, %{"kind" => "dm", "userIds" => ids}} when is_list(ids) -> ids
      _ -> []
    end
  end

  def dm_channel_ids(user_id) do
    case url() do
      nil ->
        :local

      _ ->
        case get_json("/internal/users/#{user_id}/dms") do
          {:ok, %{"channelIds" => ids}} when is_list(ids) -> ids
          _ -> []
        end
    end
  end

  def member?(user_id, guild_id) do
    cond do
      not uuid?(guild_id) -> false
      url() == nil -> true
      true -> match?({:ok, _}, remote(url() <> "/internal/guilds/#{guild_id}/members/#{user_id}"))
    end
  end

  defp get_json(path) do
    case url() do
      nil ->
        :unavailable

      base ->
        remote_body(base <> path)
    end
  end

  defp remote_body(url) do
    token = Application.fetch_env!(:media, :internal_token)
    headers = [{"x-internal-token", token}]

    case :hackney.request(:get, url, headers, "", [:with_body, recv_timeout: 3_000]) do
      {:ok, 200, _headers, body} -> {:ok, Jason.decode!(body)}
      _ -> :error
    end
  end

  defp remote(url) do
    token = Application.fetch_env!(:media, :internal_token)
    headers = [{"x-internal-token", token}]

    case :hackney.request(:get, url, headers, "", [:with_body, recv_timeout: 3_000]) do
      {:ok, 200, _headers, body} ->
        data = Jason.decode!(body)
        {:ok, %{guild_id: data["guildId"], kind: data["kind"]}}

      {:ok, 204, _headers, _body} ->
        {:ok, %{}}

      {:ok, 403, _, _} ->
        {:error, :forbidden}

      _ ->
        {:error, :not_ready}
    end
  end

  defp url do
    case Application.get_env(:media, :messaging_url) do
      value when is_binary(value) and value != "" -> String.trim_trailing(value, "/")
      _ -> nil
    end
  end

  defp uuid?(id), do: match?({:ok, _}, Ecto.UUID.cast(to_string(id)))

  defp invalid(field, message) do
    %Media.Voice.Participant{}
    |> Ecto.Changeset.change(%{})
    |> Ecto.Changeset.add_error(field, message)
  end
end
