defmodule Core.EconomyIdentity do
  @moduledoc false
  def fetch(user) do
    base = Application.get_env(:core, :auth_url)

    if is_binary(base) do
      case Req.get(String.trim_trailing(base, "/") <> "/internal/users/#{user}/economy",
             headers: [
               {"x-internal-token", Application.fetch_env!(:core, :internal_token)},
               {"x-forwarded-proto", "https"}
             ],
             retry: false,
             receive_timeout: 2000,
             connect_options: [timeout: 2000]
           ) do
        {:ok, %{status: 200, body: body}} -> {:ok, body}
        {:ok, %{status: 404}} -> {:error, :not_found}
        _ -> {:error, :unavailable}
      end
    else
      {:error, :unavailable}
    end
  end
end
