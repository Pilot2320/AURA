defmodule Media.Channels do
  @moduledoc """
  Проверка, что пользователь состоит в канале или клане.
  Спрашивает messaging по внутреннему токену. В тестах адрес не задан — пропускаем.
  """

  require Logger

  def authorize(user_id, channel_id) do
    cond do
      not uuid?(channel_id) ->
        {:error, invalid(:channel_id, "Некорректный канал")}

      url() == nil and core_url() == nil ->
        {:ok, %{guild_id: nil, kind: "voice"}}

      true ->
        remote_channel_access(user_id, channel_id)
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

  def check_member(user_id, guild_id) do
    cond do
      not uuid?(guild_id) ->
        {:error, :forbidden}

      url() == nil and core_url() == nil ->
        :ok

      true ->
        case remote_member(user_id, guild_id) do
          {:ok, _} -> :ok
          {:error, :forbidden} -> {:error, :forbidden}
          {:error, other} -> {:error, other}
        end
    end
  end

  def member?(user_id, guild_id) do
    check_member(user_id, guild_id) == :ok
  end

  defp remote_member(user_id, guild_id) do
    res =
      if url() do
        remote(url() <> "/internal/guilds/#{guild_id}/members/#{user_id}")
      else
        {:error, :unavailable}
      end

    case res do
      {:ok, _} = ok ->
        ok

      {:error, reason} when reason in [:forbidden, :not_found] ->
        if core_url() do
          case remote(core_url() <> "/internal/guilds/#{guild_id}/members/#{user_id}") do
            {:ok, _} = ok -> ok
            {:error, reason} when reason in [:forbidden, :not_found] -> {:error, :forbidden}
            error -> error
          end
        else
          {:error, :forbidden}
        end

      {:error, :unavailable} ->
        if core_url() do
          case remote(core_url() <> "/internal/guilds/#{guild_id}/members/#{user_id}") do
            {:ok, _} = ok -> ok
            {:error, reason} when reason in [:forbidden, :not_found] -> {:error, :forbidden}
            fallback_err -> fallback_err
          end
        else
          {:error, :unavailable}
        end
    end
  end

  defp remote_channel_access(user_id, channel_id) do
    res =
      if url() do
        remote(url() <> "/internal/channels/#{channel_id}/access/#{user_id}")
      else
        {:error, :unavailable}
      end

    case res do
      {:ok, _} = ok ->
        ok

      {:error, reason} when reason in [:forbidden, :not_found] ->
        if core_url() do
          case remote(core_url() <> "/internal/channels/#{channel_id}/access/#{user_id}") do
            {:ok, _} = ok ->
              ok

            {:error, :not_found} ->
              {:error, :not_found}

            {:error, :forbidden} ->
              {:error, :forbidden}

            error ->
              error
          end
        else
          if reason == :not_found, do: {:error, :not_found}, else: {:error, :forbidden}
        end

      {:error, :unavailable} ->
        if core_url() do
          case remote(core_url() <> "/internal/channels/#{channel_id}/access/#{user_id}") do
            {:ok, _} = ok ->
              ok

            {:error, reason} when reason in [:forbidden, :not_found] ->
              if reason == :not_found, do: {:error, :not_found}, else: {:error, :forbidden}

            fallback_err ->
              fallback_err
          end
        else
          {:error, :unavailable}
        end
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
    token = Application.fetch_env!(:media, :internal_token) |> String.trim() |> String.trim("\"")
    headers = [{"x-internal-token", token}, {"x-forwarded-proto", "https"}]

    case :hackney.request(:get, url, headers, "", [:with_body, recv_timeout: 3_000]) do
      {:ok, 200, _headers, body} ->
        {:ok, Jason.decode!(body)}

      {:ok, 401, _headers, body} ->
        Logger.error(
          "Media.Channels: 401 Unauthorized from #{url} — mismatching INTERNAL_TOKEN: #{inspect(body)}"
        )

        {:error, :unavailable}

      {:ok, status, _headers, body} ->
        Logger.error("Media.Channels: HTTP #{status} from #{url}: #{inspect(body)}")
        {:error, :unavailable}

      {:error, reason} ->
        Logger.error("Media.Channels: failed request to #{url}: #{inspect(reason)}")
        {:error, :unavailable}
    end
  end

  defp remote(url) do
    token = Application.fetch_env!(:media, :internal_token) |> String.trim() |> String.trim("\"")
    headers = [{"x-internal-token", token}, {"x-forwarded-proto", "https"}]

    case :hackney.request(:get, url, headers, "", [:with_body, recv_timeout: 3_000]) do
      {:ok, 200, _headers, body} ->
        data = Jason.decode!(body)
        {:ok, %{guild_id: data["guildId"], kind: data["kind"]}}

      {:ok, 204, _headers, _body} ->
        {:ok, %{}}

      {:ok, 401, _headers, body} ->
        Logger.error(
          "Media.Channels: 401 Unauthorized from #{url} — mismatching INTERNAL_TOKEN: #{inspect(body)}"
        )

        {:error, :unavailable}

      {:ok, 403, _, _} ->
        {:error, :forbidden}

      {:ok, 404, _, _} ->
        {:error, :not_found}

      {:ok, status, _headers, body} ->
        Logger.error("Media.Channels: HTTP #{status} from #{url}: #{inspect(body)}")
        {:error, :unavailable}

      {:error, reason} ->
        Logger.error("Media.Channels: failed request to #{url}: #{inspect(reason)}")
        {:error, :unavailable}
    end
  end

  defp url do
    case Application.get_env(:media, :messaging_url) do
      value when is_binary(value) and value != "" -> String.trim_trailing(value, "/")
      _ -> nil
    end
  end

  defp core_url do
    case Application.get_env(:media, :core_url) do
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
