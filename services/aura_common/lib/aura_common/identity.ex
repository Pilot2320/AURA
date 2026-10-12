defmodule AuraCommon.Identity do
  @moduledoc "Общие initials и цвет аватара. Одинаково в auth и core."

  @palette ~w(#2E9F8F #E0569A #3A7BDB #7B4DFF #0E7490 #F08A3C)
  @vowels MapSet.new(~w(a e i o u y а е ё и о у ы э ю я))

  def initials(nickname) when is_binary(nickname) do
    chars = nickname |> String.trim() |> String.graphemes()

    case chars do
      [] ->
        "?"

      [one] ->
        String.upcase(one)

      [first | rest] ->
        second = Enum.find(rest, fn g -> consonant?(g) end) || List.first(rest)
        String.upcase(first <> second)
    end
  end

  def palette, do: @palette

  def color(user_id) do
    Enum.at(@palette, :erlang.phash2(to_string(user_id), length(@palette)))
  end

  def valid_color?(color) when is_binary(color) do
    down = String.downcase(color)
    Enum.any?(@palette, &(String.downcase(&1) == down))
  end

  def valid_color?(_), do: false

  def canonical_color(color) when is_binary(color) do
    down = String.downcase(color)
    Enum.find(@palette, &(String.downcase(&1) == down))
  end

  def user(id, nickname, extra \\ %{}) do
    Map.merge(
      %{
        id: id,
        nickname: nickname,
        initials: initials(nickname),
        color: color(id),
        presence: "offline"
      },
      extra
    )
  end

  defp consonant?(grapheme) do
    down = String.downcase(grapheme)
    String.length(down) == 1 and down not in @vowels and Regex.match?(~r/^[\p{L}]$/u, down)
  end
end
