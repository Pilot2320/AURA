defmodule Core.ShopRandom do
  @moduledoc "Unbiased cryptographic integer sampling. No client seed or client result."
  def below(n) when is_integer(n) and n > 0 and n <= 1_000_000_000_000 do
    limit = 0x1_0000_0000_0000_0000
    cutoff = limit - rem(limit, n)
    value = :binary.decode_unsigned(:crypto.strong_rand_bytes(8))
    if value < cutoff, do: rem(value, n), else: below(n)
  end

  def pick(pool), do: choose(pool, below(Enum.sum(Enum.map(pool, & &1["weight"]))))

  defp choose([entry | rest], roll) do
    if roll < entry["weight"], do: entry["item_id"], else: choose(rest, roll - entry["weight"])
  end
end
