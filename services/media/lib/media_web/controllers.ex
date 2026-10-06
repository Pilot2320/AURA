defmodule MediaWeb.HealthController do
  use MediaWeb, :controller

  def show(conn, _), do: json(conn, %{status: "ok"})
end

defmodule MediaWeb.FallbackController do
  use MediaWeb, :controller

  def call(conn, reason), do: AuraCommon.Error.fallback(conn, reason)
end

defmodule MediaWeb.UploadController do
  use MediaWeb, :controller

  action_fallback MediaWeb.FallbackController

  def create(conn, %{"file" => %Plug.Upload{} = upload}) do
    with {:ok, file} <- Media.Files.store(conn.assigns.current_user_id, upload) do
      conn |> put_status(201) |> json(Media.Files.public(file))
    end
  end

  def create(_conn, _), do: {:error, :not_found}
end

defmodule MediaWeb.FileController do
  use MediaWeb, :controller

  def show(conn, %{"id" => id}) do
    case Media.Files.get(id) do
      nil ->
        AuraCommon.Error.send(conn, 404, "not_found", "Файл не найден")

      file ->
        conn
        |> put_resp_content_type(file.content_type, nil)
        |> put_resp_header("cache-control", "public, max-age=86400")
        |> send_file(200, Media.Files.path(file))
    end
  end

  def internal(conn, %{"id" => id}) do
    case Media.Files.get(id) do
      nil -> AuraCommon.Error.send(conn, 404, "not_found", "Файл не найден")
      file -> json(conn, Media.Files.public(file))
    end
  end
end

defmodule MediaWeb.VoiceController do
  use MediaWeb, :controller

  def current(conn, _) do
    json(conn, Media.Voice.current(conn.assigns.current_user_id))
  end

  def token(conn, _params) do
    _ = {conn.assigns.current_user_id, Media.LiveKit.Token}

    AuraCommon.Error.send(
      conn,
      501,
      "not_ready",
      "Голос и демонстрация экрана появятся через LiveKit"
    )
  end

  def webhook(conn, params) do
    Media.LiveKit.Webhook.accept(inspect(params))
    json(conn, %{ok: true})
  end
end

defmodule MediaWeb.StreamController do
  use MediaWeb, :controller

  def featured(conn, %{"id" => guild_id}) do
    json(conn, Media.Streams.featured(guild_id))
  end
end
