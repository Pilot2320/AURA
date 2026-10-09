defmodule Desktop.Catalog do
  @moduledoc """
  Сборки, которые лежат в каталоге релизов.

  Новую сборку кладут в каталог, сервис подхватывает её без перезапуска.
  Текст «что нового» — файл `notes.txt` рядом со сборками.

  Сайт отдаёт установщик: `AURA-1.2.0.dmg`, `AURA-1.2.0-win-x64-setup.exe`.
  Программа обновляется из zip: `AURA-1.2.0-mac-arm64.zip` (внутри `Aura.app`),
  `AURA-1.2.0-win-x64.zip` (внутри `Aura.exe` и файлы рядом).
  Ключи платформ: `darwin-arm64`, `darwin-x64`, `windows-x64`, `windows-arm64`.
  """

  @platforms ~w(darwin-arm64 darwin-x64 windows-x64 windows-arm64)

  def dir do
    Application.get_env(:desktop, :releases_dir)
  end

  def platforms, do: @platforms

  def list(directory \\ dir()) do
    directory
    |> Path.expand()
    |> files()
    |> Enum.flat_map(&classify/1)
  end

  def notes(directory \\ dir()) do
    path = Path.join(Path.expand(directory), "notes.txt")

    case File.read(path) do
      {:ok, text} -> String.trim(text)
      _ -> ""
    end
  end

  @doc "Zip, из которого программа заменяет свои файлы. Установщик для этого не годится."
  def archive(platform, directory \\ dir()) when platform in @platforms do
    directory
    |> list()
    |> Enum.filter(&(&1.platform == platform and &1.kind == :archive))
    |> Enum.max_by(& &1.version_key, &>=/2, fn -> nil end)
  end

  def latest(platform, directory \\ dir()) when platform in @platforms do
    releases =
      directory
      |> list()
      |> Enum.filter(&(&1.platform == platform))

    case Enum.max_by(releases, & &1.version_key, &>=/2, fn -> nil end) do
      nil ->
        nil

      top ->
        releases
        |> Enum.filter(&(&1.version_key == top.version_key))
        |> Enum.max_by(&update_rank/1, &>=/2, fn -> nil end)
    end
  end

  def installer(os, directory \\ dir()) when os in [:mac, :windows] do
    platforms =
      if os == :mac, do: ~w(darwin-arm64 darwin-x64), else: ~w(windows-x64 windows-arm64)

    releases =
      directory
      |> list()
      |> Enum.filter(&(&1.platform in platforms))

    case Enum.max_by(releases, & &1.version_key, &>=/2, fn -> nil end) do
      nil ->
        nil

      top ->
        releases
        |> Enum.filter(&(&1.version_key == top.version_key))
        |> Enum.max_by(&download_rank(&1.filename), &>=/2, fn -> nil end)
    end
  end

  def file(filename, directory \\ dir()) do
    safe = Path.basename(filename)
    path = Path.join(Path.expand(directory), safe)

    if safe == filename and File.regular?(path) and classify(path) != [] do
      path
    else
      nil
    end
  end

  def file_url(filename) do
    base =
      Application.get_env(:desktop, :public_base_url, "")
      |> to_string()
      |> String.trim_trailing("/")

    path = "/desktop/updates/files/" <> URI.encode(filename)
    if base == "", do: path, else: base <> path
  end

  defp files(directory) do
    case File.ls(directory) do
      {:ok, names} ->
        names
        |> Enum.map(&Path.join(directory, &1))
        |> Enum.filter(&File.regular?/1)

      _ ->
        []
    end
  end

  defp classify(path) do
    name = Path.basename(path)

    with [_, version, rest] <- Regex.run(~r/^AURA-(\d+\.\d+\.\d+)(.*)$/, name),
         key when not is_nil(key) <- version_key(version) do
      rest
      |> platforms_for()
      |> Enum.map(fn platform ->
        %{
          version: version,
          version_key: key,
          platform: platform,
          kind: kind(name),
          filename: name,
          path: path
        }
      end)
    else
      _ -> []
    end
  end

  defp platforms_for(rest) do
    cond do
      String.contains?(rest, "win-arm64") ->
        ["windows-arm64"]

      String.contains?(rest, "win-x64") ->
        ["windows-x64"]

      String.contains?(rest, "mac-arm64") or String.contains?(rest, "darwin-arm64") ->
        ["darwin-arm64"]

      String.contains?(rest, "mac-x64") or String.contains?(rest, "darwin-x64") ->
        ["darwin-x64"]

      String.ends_with?(rest, ".dmg") or String.ends_with?(rest, ".pkg") ->
        ["darwin-arm64", "darwin-x64"]

      true ->
        []
    end
  end

  defp kind(name) do
    if String.ends_with?(name, ".zip"), do: :archive, else: :installer
  end

  defp update_rank(release) do
    if release.kind == :archive, do: 10, else: download_rank(release.filename)
  end

  defp download_rank(name) do
    cond do
      String.ends_with?(name, ".dmg") or String.ends_with?(name, ".exe") -> 4
      String.ends_with?(name, ".pkg") -> 3
      String.ends_with?(name, ".zip") -> 2
      true -> 1
    end
  end

  defp version_key(version) do
    case Regex.run(~r/^(\d+)\.(\d+)\.(\d+)(?:-(.+))?$/, version) do
      [_, major, minor, patch] ->
        {String.to_integer(major), String.to_integer(minor), String.to_integer(patch), ""}

      [_, major, minor, patch, pre] ->
        {String.to_integer(major), String.to_integer(minor), String.to_integer(patch), pre}

      _ ->
        nil
    end
  end
end
