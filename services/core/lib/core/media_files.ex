defmodule Core.MediaFiles do
  @moduledoc "Проверка картинки профиля и клана. Байты лежат в media, здесь только fileId."

  require Logger

  @max_bytes 8 * 1024 * 1024

  def url(nil), do: nil

  # Подписанная ссылка (AuraCommon.FileUrl): media отдаёт файл только по ней
  def url(id) when is_binary(id),
    do: AuraCommon.FileUrl.sign(id, Application.fetch_env!(:core, :internal_token))

  def check(_user_id, nil), do: {:ok, nil}
  def check(_user_id, ""), do: {:ok, nil}

  def check(user_id, id) do
    with {:ok, id} <- cast_id(id) do
      case media_url() do
        nil -> {:ok, id}
        url -> remote(url, user_id, id)
      end
    end
  end

  defp cast_id(id) do
    case Ecto.UUID.cast(to_string(id)) do
      {:ok, uuid} -> {:ok, uuid}
      :error -> {:error, :invalid}
    end
  end

  defp remote(base, user_id, id) do
    token = Application.fetch_env!(:core, :internal_token) |> String.trim() |> String.trim("\"")
    endpoint = String.trim_trailing(base, "/") <> "/internal/files/" <> id
    headers = [{"x-internal-token", token}, {"x-forwarded-proto", "https"}]

    case :hackney.request(:get, endpoint, headers, "", [:with_body, recv_timeout: 3_000]) do
      {:ok, 200, _headers, body} ->
        data = Jason.decode!(body)

        cond do
          String.downcase(to_string(data["ownerId"])) != String.downcase(to_string(user_id)) ->
            {:error, :forbidden_file}

          data["kind"] != "image" ->
            {:error, :not_image}

          is_integer(data["sizeBytes"]) and data["sizeBytes"] > @max_bytes ->
            {:error, :too_big}

          true ->
            {:ok, id}
        end

      {:ok, 401, _headers, body} ->
        Logger.error(
          "Core.MediaFiles: 401 Unauthorized from #{endpoint} — mismatching INTERNAL_TOKEN: #{inspect(body)}"
        )

        {:error, :unavailable}

      {:ok, 404, _, _} ->
        {:error, :missing}

      {:ok, status, _headers, body} ->
        Logger.error("Core.MediaFiles: HTTP #{status} from #{endpoint}: #{inspect(body)}")
        {:error, :unavailable}

      {:error, reason} ->
        Logger.error("Core.MediaFiles: request to #{endpoint} failed: #{inspect(reason)}")
        {:error, :unavailable}
    end
  end

  defp media_url do
    case Application.get_env(:core, :media_url) do
      value when is_binary(value) and value != "" -> value
      _ -> nil
    end
  end
end
