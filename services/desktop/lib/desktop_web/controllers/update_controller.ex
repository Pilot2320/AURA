defmodule DesktopWeb.UpdateController do
  use DesktopWeb, :controller

  def health(conn, _), do: json(conn, %{status: "ok"})

  def downloads(conn, _) do
    json(conn, %{
      version: newest_installer_version(),
      notes: Desktop.Catalog.notes(),
      mac: card(:mac),
      windows: card(:windows)
    })
  end

  def current(conn, params) do
    platform = params["platform"]
    {version, notes, platforms} = update_catalog()

    body = %{
      current: version,
      version: version,
      notes: notes,
      platforms: platforms
    }

    body =
      case release_for(platform) do
        nil -> body
        release -> Map.put(body, :update, offer(release, notes))
      end

    json(conn, body)
  end

  def file(conn, %{"name" => name}) do
    case Desktop.Catalog.file(name) do
      nil ->
        conn
        |> put_status(404)
        |> json(%{error: %{code: "not_found", message: "Сборка не найдена"}})

      path ->
        conn
        |> put_resp_header(
          "content-disposition",
          "attachment; filename=\"#{Path.basename(path)}\""
        )
        |> send_file(200, path)
    end
  end

  def feed(conn, params) do
    platform = params["platform"] || "windows-x64"

    conn =
      conn
      |> put_resp_content_type("text/event-stream")
      |> put_resp_header("cache-control", "no-cache")
      |> send_chunked(200)

    stream(conn, platform, nil)
  end

  defp stream(conn, platform, seen) do
    release = Desktop.Catalog.archive(platform)
    version = release && release.version

    conn =
      if release && version != seen do
        payload =
          Jason.encode!(offer(release, Desktop.Catalog.notes()))

        case chunk(conn, "event: desktop-update\ndata: #{payload}\n\n") do
          {:ok, conn} -> conn
          {:error, _} -> nil
        end
      else
        conn
      end

    case conn && chunk(conn, ": ping\n\n") do
      {:ok, conn} ->
        Process.sleep(15_000)
        stream(conn, platform, version || seen)

      _ ->
        conn
    end
  end

  defp card(os) do
    case Desktop.Catalog.installer(os) do
      nil ->
        nil

      release ->
        %{
          version: release.version,
          filename: release.filename,
          url: Desktop.Catalog.file_url(release.filename)
        }
    end
  end

  # Версия в манифесте — общая. В карту попадают только zip этой версии,
  # иначе клиент без ?platform= скачал бы чужой или старый архив.
  defp update_catalog do
    notes = Desktop.Catalog.notes()

    archives =
      Desktop.Catalog.platforms()
      |> Enum.flat_map(fn platform ->
        case Desktop.Catalog.archive(platform) do
          nil -> []
          release -> [{platform, release}]
        end
      end)

    version =
      archives
      |> Enum.map(fn {_platform, release} -> release end)
      |> Enum.max_by(& &1.version_key, &>=/2, fn -> nil end)
      |> case do
        nil -> "0.0.0"
        release -> release.version
      end

    platforms =
      archives
      |> Enum.filter(fn {_platform, release} -> release.version == version end)
      |> Map.new(fn {platform, release} ->
        {platform, %{url: Desktop.Catalog.file_url(release.filename)}}
      end)

    {version, notes, platforms}
  end

  defp release_for(platform)
       when platform in ["darwin-arm64", "darwin-x64", "windows-x64", "windows-arm64"] do
    Desktop.Catalog.archive(platform)
  end

  defp release_for(_), do: nil

  defp offer(release, notes) do
    %{
      version: release.version,
      notes: notes,
      platform: release.platform,
      url: Desktop.Catalog.file_url(release.filename)
    }
  end

  defp newest_installer_version do
    [:mac, :windows]
    |> Enum.map(&Desktop.Catalog.installer/1)
    |> Enum.reject(&is_nil/1)
    |> Enum.max_by(& &1.version_key, &>=/2, fn -> nil end)
    |> case do
      nil -> "0.0.0"
      release -> release.version
    end
  end
end
