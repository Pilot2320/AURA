defmodule AuraCommon.Banned do
  @moduledoc """
  Забаненные игроки в памяти сервиса (#41). Сам бан хранит auth: вход и продление сессии он не пускает. Но токен
  доступа живёт ещё до 15 минут — чтобы игрок вылетел сразу, core и messaging по событию `user.banned` заносят его
  сюда и отвечают 401 даже на ещё не истёкший токен, `user.unbanned` — убирает.

  Хранится в persistent_term: читается на каждом запросе, меняется редко. После перезапуска сервиса список пуст —
  это не дыра: старые токены к тому времени почти истекли, а новых auth забаненному не выдаст.
  """

  @key {__MODULE__, :ids}

  @doc "until — DateTime/ISO 8601 или nil (навсегда)"
  def put(user_id, until) when is_binary(user_id) do
    :persistent_term.put(@key, Map.put(all(), String.downcase(user_id), to_unix(until)))
  end

  def delete(user_id) when is_binary(user_id) do
    :persistent_term.put(@key, Map.delete(all(), String.downcase(user_id)))
  end

  def banned?(user_id) when is_binary(user_id) do
    case Map.fetch(all(), String.downcase(user_id)) do
      {:ok, :forever} -> true
      {:ok, until} -> until > System.system_time(:second)
      :error -> false
    end
  end

  def banned?(_), do: false

  defp all, do: :persistent_term.get(@key, %{})

  defp to_unix(nil), do: :forever
  defp to_unix(%DateTime{} = at), do: DateTime.to_unix(at)

  defp to_unix(iso) when is_binary(iso) do
    case DateTime.from_iso8601(iso) do
      {:ok, at, _} -> DateTime.to_unix(at)
      _ -> :forever
    end
  end
end
