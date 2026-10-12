defmodule Messaging.Peers do
  @moduledoc "Друзья и собеседники личек — им уходит presence вне общего клана."

  import Ecto.Query
  alias Messaging.Chat.DirectChannel
  alias Messaging.Repo

  def ids(user_id) do
    Enum.uniq(dm_partners(user_id) ++ friends(user_id))
  rescue
    _ -> dm_partners(user_id)
  end

  defp dm_partners(user_id) do
    from(d in DirectChannel, where: d.user_a == ^user_id or d.user_b == ^user_id)
    |> Repo.all()
    |> Enum.map(fn row -> if row.user_a == user_id, do: row.user_b, else: row.user_a end)
  end

  defp friends(user_id) do
    case Application.get_env(:messaging, :core_url) do
      url when is_binary(url) and url != "" ->
        token = Application.fetch_env!(:messaging, :internal_token)
        endpoint = String.trim_trailing(url, "/") <> "/internal/users/" <> user_id <> "/friends"

        case Req.get(endpoint,
               headers: [{"x-internal-token", token}, {"x-forwarded-proto", "https"}],
               receive_timeout: 2_000
             ) do
          {:ok, %{status: 200, body: %{"friendIds" => ids}}} when is_list(ids) -> ids
          _ -> []
        end

      _ ->
        []
    end
  end
end
