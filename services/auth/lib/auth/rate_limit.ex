defmodule Auth.RateLimit do
  @moduledoc "Простой лимит попыток входа: 10 в минуту на IP и почту."

  @table :auth_login_limits

  def setup do
    if :ets.whereis(@table) == :undefined, do: :ets.new(@table, [:named_table, :public, :set])
    :ok
  end

  def allow?(key, limit, window_ms) do
    now = System.system_time(:millisecond)

    hits =
      case :ets.lookup(@table, key) do
        [{^key, stamps}] -> Enum.filter(stamps, &(now - &1 < window_ms))
        [] -> []
      end

    if length(hits) >= limit do
      :ets.insert(@table, {key, hits})
      false
    else
      :ets.insert(@table, {key, [now | hits]})
      true
    end
  end
end
