defmodule AuraCommon.Params do
  @moduledoc "Входящий JSON camelCase → snake_case для changeset."

  def snake(%_{} = struct), do: struct

  def snake(map) when is_map(map) do
    Map.new(map, fn {k, v} -> {underscore(k), snake(v)} end)
  end

  def snake(list) when is_list(list), do: Enum.map(list, &snake/1)
  def snake(other), do: other

  def camel_key(field) do
    [first | rest] = field |> to_string() |> String.split("_")
    Enum.join([first | Enum.map(rest, &String.capitalize/1)])
  end

  defp underscore(key) when is_binary(key), do: Macro.underscore(key)
  defp underscore(key), do: key
end
