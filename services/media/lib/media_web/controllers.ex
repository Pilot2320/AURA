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
    with {:ok, file} <-
           Media.Files.store(
             conn.assigns.current_user_id,
             upload,
             conn.assigns.upload_reservation
           ) do
      conn |> put_status(201) |> json(Media.Files.public(file))
    end
  end

  def create(_conn, _), do: {:error, :not_found}
end

defmodule MediaWeb.FileController do
  use MediaWeb, :controller

  # Файл — только по подписанной ссылке (AuraCommon.FileUrl): без подписи, с чужой или просроченной — 403.
  # Раньше любой, у кого была ссылка (переслали, подсмотрели), скачивал файл без входа: фото из личек, голосовые
  def show(conn, %{"id" => id} = params) do
    with true <- Media.Files.signed?(id, params["e"], params["s"]),
         %{} = file <- Media.Files.get(id) do
      max_age = max(AuraCommon.FileUrl.expires_at(params["e"]) - System.system_time(:second), 0)

      conn
      |> put_resp_content_type(file.content_type, nil)
      |> put_resp_header("cache-control", "private, max-age=#{min(max_age, 86_400)}")
      |> send_file(200, Media.Files.path(file))
    else
      false -> AuraCommon.Error.send(conn, 403, "forbidden", "Ссылка на файл недействительна")
      nil -> AuraCommon.Error.send(conn, 404, "not_found", "Файл не найден")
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

  action_fallback MediaWeb.FallbackController

  def current(conn, _) do
    json(conn, Media.Voice.current(conn.assigns.current_user_id))
  end

  def dm_rooms(conn, _) do
    json(conn, Media.Voice.dm_rooms(conn.assigns.current_user_id))
  end

  def token(conn, %{"channel_id" => channel_id} = params) do
    join(conn, params |> Map.put("channel_id", channel_id))
  end

  def token(_conn, _), do: {:error, :not_found}

  def join(conn, %{"channel_id" => channel_id} = params) do
    user_id = conn.assigns.current_user_id
    nickname = conn.assigns.claims[:nickname] || conn.assigns.claims["nickname"]

    with {:ok, payload} <-
           Media.Voice.join(
             user_id,
             nickname,
             channel_id,
             Map.put(params, "session_id", conn.assigns.claims.session_id)
           ) do
      json(conn, payload)
    end
  end

  def join(_conn, _), do: {:error, :not_found}

  def leave(conn, _) do
    Media.Voice.leave(conn.assigns.current_user_id)
    send_resp(conn, 204, "")
  end

  def screen(conn, %{"active" => active}) when is_boolean(active) do
    with {:ok, session} <- Media.Voice.screen(conn.assigns.current_user_id, active) do
      json(conn, session)
    end
  end

  def screen(conn, _), do: Media.Voice.screen(conn.assigns.current_user_id, :bad)

  def state(conn, params) do
    with {:ok, session} <- Media.Voice.set_state(conn.assigns.current_user_id, params) do
      json(conn, session)
    end
  end

  def rooms(conn, %{"id" => guild_id}) do
    case Media.Channels.check_member(conn.assigns.current_user_id, guild_id) do
      :ok ->
        json(conn, Media.Voice.rooms(guild_id))

      {:error, :forbidden} ->
        AuraCommon.Error.send(conn, 403, "forbidden", "Нет доступа к клану")

      {:error, _} ->
        AuraCommon.Error.send(
          conn,
          503,
          "service_unavailable",
          "Сервис временно недоступен, попробуйте позже"
        )
    end
  end

  def webhook(conn, _params) do
    body =
      conn.assigns
      |> Map.get(:raw_body, [])
      |> Enum.reverse()
      |> IO.iodata_to_binary()

    auth = conn |> get_req_header("authorization") |> List.first()

    case Media.LiveKit.Webhook.accept(body, auth) do
      :ok ->
        json(conn, %{ok: true})

      {:error, :forbidden} ->
        AuraCommon.Error.send(conn, 401, "unauthorized", "Подпись вебхука не сошлась")
    end
  end
end

defmodule MediaWeb.StreamController do
  use MediaWeb, :controller

  action_fallback MediaWeb.FallbackController

  def create_standalone(conn, params) do
    user = conn.assigns.current_user_id
    nickname = conn.assigns.claims[:nickname] || conn.assigns.claims["nickname"]

    with {:ok, payload} <-
           Media.Streams.start(
             user,
             nickname,
             nil,
             Map.put(params, "session_id", conn.assigns.claims.session_id)
           ),
         do: conn |> put_status(201) |> json(payload)
  end

  def channel(conn, %{"id" => id}) do
    with :ok <- Media.Users.check(id),
         do: json(conn, Media.Streams.channel(id, conn.assigns.current_user_id))
  end

  def followers(conn, %{"id" => id}) do
    with :ok <- Media.Users.check(id), do: json(conn, Media.Streams.followers(id))
  end

  def followed_channels(conn, _),
    do: json(conn, Media.Streams.followed_channels(conn.assigns.current_user_id))

  def follow_host(conn, %{"id" => id}) do
    with {:ok, state} <- Media.Streams.follow_host(conn.assigns.current_user_id, id),
         do: json(conn, state)
  end

  def unfollow_host(conn, %{"id" => id}) do
    with {:ok, state} <- Media.Streams.unfollow_host(conn.assigns.current_user_id, id),
         do: json(conn, state)
  end

  # Эфир клана — только участникам, как и список эфиров клана (раньше отдавался по id любого клана)
  def featured(conn, %{"id" => guild_id}),
    do: for_member(conn, guild_id, fn -> Media.Streams.featured(guild_id) end)

  def index(conn, %{"id" => guild_id}),
    do: for_member(conn, guild_id, fn -> Media.Streams.list_guild(guild_id) end)

  defp for_member(conn, guild_id, fetch) do
    case Media.Channels.check_member(conn.assigns.current_user_id, guild_id) do
      :ok ->
        json(conn, fetch.())

      {:error, :forbidden} ->
        AuraCommon.Error.send(conn, 403, "forbidden", "Нет доступа к клану")

      {:error, _} ->
        AuraCommon.Error.send(
          conn,
          503,
          "service_unavailable",
          "Сервис временно недоступен, попробуйте позже"
        )
    end
  end

  def live(conn, _) do
    json(conn, Media.Streams.list_live())
  end

  def following(conn, _) do
    json(conn, Media.Streams.following(conn.assigns.current_user_id))
  end

  def show(conn, %{"id" => id}) do
    with {:ok, stream} <- Media.Streams.show(id, conn.assigns.current_user_id) do
      json(conn, stream)
    end
  end

  def create(conn, %{"id" => guild_id} = params) do
    user_id = conn.assigns.current_user_id
    nickname = conn.assigns.claims[:nickname] || conn.assigns.claims["nickname"]

    with {:ok, payload} <-
           Media.Streams.start(
             user_id,
             nickname,
             guild_id,
             Map.put(params, "session_id", conn.assigns.claims.session_id)
           ) do
      conn |> put_status(201) |> json(payload)
    end
  end

  def stop(conn, %{"id" => id}) do
    with {:ok, stream} <- Media.Streams.stop(conn.assigns.current_user_id, id) do
      json(conn, stream)
    end
  end

  def token(conn, %{"id" => id}) do
    user_id = conn.assigns.current_user_id
    nickname = conn.assigns.claims[:nickname] || conn.assigns.claims["nickname"]

    with {:ok, payload} <-
           Media.Streams.viewer_token(user_id, nickname, id, conn.assigns.claims.session_id) do
      json(conn, payload)
    end
  end

  def follow(conn, %{"id" => id}) do
    with {:ok, state} <- Media.Streams.follow(conn.assigns.current_user_id, id) do
      json(conn, state)
    end
  end

  def unfollow(conn, %{"id" => id}) do
    with {:ok, state} <- Media.Streams.unfollow(conn.assigns.current_user_id, id) do
      json(conn, state)
    end
  end
end

defmodule MediaWeb.CacheBodyReader do
  def read_body(conn, opts) do
    with {:ok, body, conn} <- Plug.Conn.read_body(conn, opts) do
      {:ok, body, Plug.Conn.assign(conn, :raw_body, [body | conn.assigns[:raw_body] || []])}
    end
  end
end
