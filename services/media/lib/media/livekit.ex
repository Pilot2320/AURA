defmodule Media.LiveKit do
  @moduledoc false

  def public_url do
    Application.get_env(:media, :livekit_public_url) ||
      Application.get_env(:media, :livekit_url, "ws://127.0.0.1:7880")
  end

  def room_voice(channel_id), do: "voice-" <> channel_id
  def room_stream(stream_id), do: "stream-" <> stream_id
end

defmodule Media.LiveKit.Token do
  @moduledoc """
  JWT для комнаты LiveKit. Клиент подключается к публичному адресу `wss://lk.<домен>`,
  на auraoff.space это `wss://lk.auraoff.space`.
  """

  @voice_sources ["microphone", "camera", "screen_share", "screen_share_audio"]
  @host_sources ["microphone", "camera", "screen_share", "screen_share_audio"]

  def voice(user_id, nickname, channel_id, sid \\ nil) do
    build(user_id, nickname, Media.LiveKit.room_voice(channel_id),
      can_publish: true,
      session_id: sid,
      sources: @voice_sources
    )
  end

  def host(user_id, nickname, stream_id, sid \\ nil) do
    build(user_id, nickname, Media.LiveKit.room_stream(stream_id),
      can_publish: true,
      session_id: sid,
      sources: @host_sources
    )
  end

  def viewer(user_id, nickname, stream_id, sid \\ nil) do
    build(user_id, nickname, Media.LiveKit.room_stream(stream_id),
      can_publish: false,
      session_id: sid,
      sources: []
    )
  end

  def build(user_id, nickname, room, opts) do
    key = Application.fetch_env!(:media, :livekit_api_key)
    secret = Application.fetch_env!(:media, :livekit_api_secret)
    signer = Joken.Signer.create("HS256", secret)
    now = DateTime.utc_now() |> DateTime.to_unix()

    claims = %{
      "iss" => key,
      "sub" => Media.Admission.identity(user_id, Keyword.get(opts, :session_id)),
      "name" => nickname || "",
      "nbf" => now,
      "exp" => now + 2 * 60,
      "video" => %{
        "room" => room,
        "roomJoin" => true,
        "canPublish" => Keyword.get(opts, :can_publish, false),
        "canSubscribe" => true,
        "canUpdateOwnMetadata" => false,
        # Служебные сообщения в комнату — только тем, кто может вещать: зрителю эфира они не нужны,
        # а с ними он мог бы засыпать комнату ведущего
        "canPublishData" => Keyword.get(opts, :can_publish, false),
        "canPublishSources" => Keyword.get(opts, :sources, [])
      }
    }

    case Joken.generate_and_sign(%{}, claims, signer) do
      {:ok, token, _claims} -> {:ok, token}
      {:error, reason} -> {:error, reason}
    end
  end
end

defmodule Media.LiveKit.Webhook do
  @moduledoc """
  Вебхук LiveKit: `POST /voice/webhook`, снаружи `https://auraoff.space/api/voice/webhook`.
  Подпись — JWT в `Authorization`, claim `sha256` равен base64 от SHA-256 тела.
  """

  def accept(body, authorization) when is_binary(body) do
    with :ok <- verify(body, authorization),
         {:ok, event} <- Jason.decode(body) do
      apply_event(event)
      :ok
    else
      {:error, :forbidden} -> {:error, :forbidden}
      _ -> :ok
    end
  end

  def accept(_, _), do: {:error, :forbidden}

  defp verify(body, header) do
    secret = Application.get_env(:media, :livekit_api_secret, "")
    token = header |> to_string() |> String.replace_prefix("Bearer ", "") |> String.trim()

    cond do
      secret == "" or token == "" ->
        {:error, :forbidden}

      true ->
        signer = Joken.Signer.create("HS256", secret)
        digest = :crypto.hash(:sha256, body) |> Base.encode64()

        case Joken.verify(token, signer) do
          {:ok, claims} ->
            cond do
              claims["sha256"] != digest -> {:error, :forbidden}
              expired?(claims["exp"]) -> {:error, :forbidden}
              true -> :ok
            end

          _ ->
            {:error, :forbidden}
        end
    end
  end

  defp apply_event(%{"event" => event, "room" => %{"name" => room}} = payload) do
    identity = get_in(payload, ["participant", "identity"])
    identity = if is_binary(identity), do: identity |> String.split(":") |> hd(), else: identity
    source = get_in(payload, ["track", "source"]) || get_in(payload, ["track", "Source"])

    event = event |> to_string() |> String.downcase()

    if event == "participant_joined" and String.starts_with?(room, "voice-") and
         is_binary(identity) do
      Media.Events.publish("economy.activity", %{
        userId: identity,
        action: "voice",
        source: get_in(payload, ["participant", "sid"]) || room,
        at: DateTime.utc_now()
      })
    end

    cond do
      String.starts_with?(room, "voice-") ->
        channel_id = String.replace_prefix(room, "voice-", "")
        Media.Voice.webhook(channel_id, event, identity, source)

      String.starts_with?(room, "stream-") ->
        stream_id = String.replace_prefix(room, "stream-", "")
        Media.Streams.webhook(stream_id, event, identity)

      true ->
        :ok
    end
  end

  defp apply_event(_), do: :ok

  defp expired?(nil), do: false
  defp expired?(exp) when is_integer(exp), do: exp < System.system_time(:second) - 30
  defp expired?(_), do: true
end
