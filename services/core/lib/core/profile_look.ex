defmodule Core.ProfileLook do
  import Ecto.Changeset

  @enums %{
    "style" => ~w(plain gradient glow),
    "emblem" => ~w(chevron blade diamond flame crown shield),
    "font" => ~w(regular blade caps),
    "frame" => ~w(accent chevron blade facets gold double flame ice),
    "pattern" => ~w(plain facets stripes chevrons diamonds),
    "scene" => ~w(violet pink teal gold indigo)
  }

  def put(changeset, attrs) do
    if Map.has_key?(attrs, "look") do
      case clean(attrs["look"], changeset.data.id) do
        {:ok, look} ->
          put_change(changeset, :look, look)

        {:error, :unavailable} ->
          add_error(changeset, :look, "Сервис медиа временно недоступен",
            validation: :service_unavailable
          )

        _ ->
          add_error(changeset, :look, "Проверьте оформление профиля (до 2 КБ)")
      end
    else
      changeset
    end
  end

  def clean(nil, _), do: {:ok, nil}

  def clean(raw, user_id) when is_map(raw) do
    with true <- byte_size(Jason.encode!(raw)) <= 2048,
         {:ok, result} <- object(Map.take(raw, ~w(nick frame card status page)), user_id) do
      {:ok, result}
    else
      {:error, :unavailable} = error -> error
      _ -> {:error, :invalid}
    end
  end

  def clean(_, _), do: {:error, :invalid}

  defp object(raw, user) do
    Enum.reduce_while(raw, {:ok, %{}}, fn {key, value}, {:ok, acc} ->
      case field(key, value, user) do
        :skip -> {:cont, {:ok, acc}}
        {:ok, result} -> {:cont, {:ok, Map.put(acc, key, result)}}
        {:error, :unavailable} = error -> {:halt, error}
        _ -> {:halt, {:error, :invalid}}
      end
    end)
  end

  defp field(key, value, _) when is_map_key(@enums, key) do
    if value in @enums[key], do: {:ok, value}, else: :error
  end

  defp field("colors", [a, b], _) do
    if hex?(a) and hex?(b), do: {:ok, [a, b]}, else: :error
  end

  defp field("accent", value, _), do: if(hex?(value), do: {:ok, value}, else: :error)

  defp field(key, value, _) when key in ["text", "emoji"] and is_binary(value) do
    limit = if key == "text", do: 60, else: 4
    if String.length(value) <= limit, do: {:ok, String.trim(value)}, else: :error
  end

  defp field("games", list, _) when is_list(list) do
    if length(list) <= 6 and Enum.all?(list, &(is_binary(&1) and String.length(&1) <= 40)),
      do: {:ok, list},
      else: :error
  end

  defp field("links", list, _) when is_list(list) do
    if length(list) <= 5 and Enum.all?(list, &link?/1), do: {:ok, list}, else: :error
  end

  defp field("gallery", list, user) when is_list(list) and length(list) <= 4 do
    Enum.reduce_while(list, {:ok, []}, fn image, {:ok, acc} ->
      id = if is_map(image), do: image["file_id"], else: nil

      result =
        if is_binary(id) and match?({:ok, _}, Ecto.UUID.cast(id)),
          do: Core.MediaFiles.check(user, id),
          else: :error

      case result do
        {:ok, id} -> {:cont, {:ok, acc ++ [%{"fileId" => id}]}}
        {:error, :unavailable} = error -> {:halt, error}
        _ -> {:halt, :error}
      end
    end)
  end

  defp field(key, value, user) when key in ["nick", "card", "status", "page"] and is_map(value) do
    allowed = %{
      "nick" => ~w(style colors emblem font),
      "card" => ~w(pattern colors),
      "status" => ~w(text emoji),
      "page" => ~w(scene accent games links gallery)
    }

    required = %{
      "nick" => ~w(style colors),
      "card" => ~w(pattern colors),
      "status" => ~w(text),
      "page" => []
    }

    if Enum.all?(required[key], &Map.has_key?(value, &1)),
      do: object(Map.take(value, allowed[key]), user),
      else: :error
  end

  defp field(key, _, _)
       when key in [
              "colors",
              "games",
              "links",
              "gallery",
              "nick",
              "card",
              "status",
              "page",
              "text",
              "emoji"
            ],
       do: :error

  defp field(_, _, _), do: :skip

  def present(nil), do: nil

  def present(look) do
    case get_in(look, ["page", "gallery"]) do
      images when is_list(images) ->
        put_in(
          look,
          ["page", "gallery"],
          Enum.map(images, fn image ->
            Map.put(image, "url", Core.MediaFiles.url(image["fileId"]))
          end)
        )

      _ ->
        look
    end
  end

  defp hex?(s), do: is_binary(s) and Regex.match?(~r/^#[0-9a-fA-F]{6}$/, s)

  defp link?(s) when is_binary(s) and byte_size(s) <= 200 do
    uri = URI.parse(s)

    uri.scheme == "https" and is_binary(uri.host) and uri.host != "" and is_nil(uri.userinfo) and
      not Regex.match?(~r/[\s"'<>()\\]/, s)
  end

  defp link?(_), do: false
end
