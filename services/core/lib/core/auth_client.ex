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
