defmodule Media.LiveKit.Token do
  @moduledoc """
  Наметка пропуска в комнату LiveKit.

  Созвон, демонстрация экрана и стрим пойдут через ваш LiveKit (`infra/docker-compose.yml`).
  Elixir только подписывает JWT: комната = id голосового канала или эфира.

  Сейчас HTTP-ручка `/voice/token` отвечает `not_ready`, чтобы клиент не открывал созвон.
  Когда голос включим, контроллер вызовет `build/4`.
  """

  def build(user_id, nickname, room, opts \\ []) do
    key = Application.fetch_env!(:media, :livekit_api_key)
    secret = Application.fetch_env!(:media, :livekit_api_secret)
    signer = Joken.Signer.create("HS256", secret)

    grants = %{
      room: room,
      roomJoin: true,
      canPublish: Keyword.get(opts, :can_publish, false),
      canSubscribe: Keyword.get(opts, :can_subscribe, true),
      canPublishSources: Keyword.get(opts, :sources, ["microphone"])
    }

    claims = %{
      "iss" => key,
      "sub" => user_id,
      "name" => nickname,
      "nbf" => DateTime.utc_now() |> DateTime.to_unix(),
      "exp" => DateTime.utc_now() |> DateTime.add(6, :hour) |> DateTime.to_unix(),
      "video" => grants
    }

    Joken.generate_and_sign(%{}, claims, signer)
  end
end

defmodule Media.LiveKit.Webhook do
  @moduledoc """
  Наметка вебхука LiveKit.

  Позже здесь проверяется подпись Authorization и публикуются события
  `voice.joined` / `voice.left`, а публикация трека `screen_share` обновляет плитку стрима.
  Сейчас тело только читается, состояние созвона не меняется.
  """

  require Logger

  def accept(body) when is_binary(body) do
    Logger.debug("LiveKit webhook (заготовка): #{byte_size(body)} байт")
    :ok
  end
end

defmodule Media.Voice do
  @moduledoc """
  Голосовая сессия. Пока LiveKit не подключён к клиенту, текущей сессии нет.
  """

  def current(_user_id), do: nil
end

defmodule Media.Streams do
  @moduledoc """
  Публичный эфир. Таблица `streams` уже есть: ведущий, чат, комната LiveKit, зрители.
  Пока ни одного эфира не поднимаем, плитка получает null.
  """

  def featured(_guild_id), do: nil
end
