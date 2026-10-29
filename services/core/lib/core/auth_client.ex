defmodule Core.AuthClient do
  @moduledoc "Пароль и удаление аккаунта живут в auth. Сюда core ходит только по внутреннему токену."

  def verify_password(user_id, password) do
    cond do
      Application.get_env(:core, :auth_password) == :test ->
        if password == "password1", do: :ok, else: {:error, :invalid_credentials}

      url = auth_url() ->
        remote(url, :post, "/internal/users/#{user_id}/password", %{password: password})

      true ->
        {:error, :not_ready}
    end
  end

  def delete_account(user_id) do
    cond do
      Application.get_env(:core, :auth_password) == :test ->
        :ok

      url = auth_url() ->
        remote(url, :delete, "/internal/users/#{user_id}", "")

      true ->
        {:error, :not_ready}
    end
  end

  @doc "Бан игрока (#41): %{\"banned\" => bool, \"bannedUntil\" => iso | nil, \"reason\" => …}"
  def ban_status(user_id), do: ban_call(user_id, :get, nil)

  def ban(user_id, reason, until),
    do: ban_call(user_id, :post, %{reason: reason, until: until})

  def unban(user_id), do: ban_call(user_id, :delete, nil)

  # В тестах core бан живёт в словаре процесса теста (запрос в тестах идёт в том же процессе)
  defp ban_call(user_id, method, body) do
    cond do
      Application.get_env(:core, :auth_password) == :test ->
        bans = Process.get(:core_test_bans, %{})

        case method do
          :get ->
            :ok

          :post ->
            Process.put(:core_test_bans, Map.put(bans, user_id, body))

          :delete ->
            Process.put(:core_test_bans, Map.delete(bans, user_id))
        end

        case Process.get(:core_test_bans, %{})[user_id] do
          nil -> {:ok, %{"banned" => false, "bannedUntil" => nil, "reason" => nil}}
          ban -> {:ok, %{"banned" => true, "bannedUntil" => ban.until, "reason" => ban.reason}}
        end

      url = auth_url() ->
        fetch(url, method, "/internal/users/#{user_id}/ban", body)

      true ->
        {:error, :not_ready}
    end
  end

  defp fetch(base, method, path, body) do
    token = Application.fetch_env!(:core, :internal_token)

    headers = [
      {"x-internal-token", token},
      {"x-forwarded-proto", "https"},
      {"content-type", "application/json"}
    ]

    endpoint = String.trim_trailing(base, "/") <> path
    payload = if body, do: Jason.encode!(body), else: ""

    case :hackney.request(method, endpoint, headers, payload, [:with_body, recv_timeout: 3_000]) do
      {:ok, 200, _, raw} -> Jason.decode(raw)
      {:ok, 404, _, _} -> {:error, :not_found}
      _ -> {:error, :not_ready}
    end
  end

  defp remote(base, method, path, body) do
    token = Application.fetch_env!(:core, :internal_token)
    payload = if is_map(body), do: Jason.encode!(body), else: ""

    headers = [
      {"x-internal-token", token},
      {"x-forwarded-proto", "https"},
      {"content-type", "application/json"}
    ]

    endpoint = String.trim_trailing(base, "/") <> path

    case :hackney.request(method, endpoint, headers, payload, [:with_body, recv_timeout: 3_000]) do
      {:ok, status, _, _} when status in [200, 204] -> :ok
      {:ok, 401, _, _} -> {:error, :invalid_credentials}
      {:ok, 404, _, _} -> :ok
      _ -> {:error, :not_ready}
    end
  end

  defp auth_url do
    case Application.get_env(:core, :auth_url) do
      value when is_binary(value) and value != "" -> value
      _ -> nil
    end
  end
end
