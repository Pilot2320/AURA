defmodule MediaWeb.VoiceAndStreamsTest do
  use MediaWeb.ConnCase, async: true

  test "созвон: токен с экраном, mute, смена канала и выход", %{conn: conn} do
    host = Ecto.UUID.generate()
    conn = authed(conn, host, "lizzy")
    first = Ecto.UUID.generate()
    second = Ecto.UUID.generate()
    guild = Ecto.UUID.generate()

    joined =
      json_response(
        post(conn, "/voice/join", %{
          "channelId" => first,
          "channelName" => "ранкед",
          "guildId" => guild
        }),
        200
      )

    assert joined["url"] =~ "127.0.0.1"
    assert joined["session"]["channelId"] == first
    assert joined["session"]["channelName"] == "ранкед"
    assert joined["session"]["participantIds"] == [host]
    assert_voice_token(joined["token"], "voice-" <> first, host, true)

    state =
      json_response(post(conn, "/voice/state", %{"muted" => true, "deafened" => false}), 200)

    assert state["mutedIds"] == [host]
    refute Map.has_key?(state, "deafenedIds") and state["deafenedIds"] == [host]

    sharing = json_response(post(conn, "/voice/screen", %{"active" => true}), 200)
    assert sharing["streamerId"] == host

    moved =
      json_response(
        post(conn, "/voice/join", %{"channelId" => second, "channelName" => "лобби"}),
        200
      )

    assert moved["session"]["channelId"] == second
    refute moved["session"]["streamerId"]

    rooms = json_response(get(conn, "/guilds/#{guild}/voice"), 200)
    assert rooms == []

    assert %{"error" => %{"code" => "validation_failed"}} =
             json_response(post(conn, "/voice/join", %{"channelId" => "не-uuid"}), 422)

    assert response(post(conn, "/voice/leave"), 204) == ""
    assert response(get(conn, "/voice/current"), 200) == "null"

    assert json_response(post(conn, "/voice/screen", %{"active" => true}), 404)["error"]["code"] ==
             "not_found"
  end

  test "эфир: подписка, зритель, второй эфир гасит первый, вебхук", %{conn: conn} do
    host = Ecto.UUID.generate()
    viewer = Ecto.UUID.generate()
    guild = Ecto.UUID.generate()
    host_conn = authed(conn, host, "host")
    viewer_conn = authed(build_conn(), viewer, "fan")

    started =
      json_response(
        post(host_conn, "/guilds/#{guild}/streams", %{
          "title" => "Ранкед с чата",
          "category" => "fps",
          "chatChannelId" => Ecto.UUID.generate()
        }),
        201
      )

    stream_id = started["stream"]["id"]
    assert started["stream"]["status"] == "live"
    assert started["stream"]["room"] == "stream-" <> stream_id
    assert started["stream"]["following"] == false
    assert_voice_token(started["token"], "stream-" <> stream_id, host, true)

    assert json_response(post(host_conn, "/streams/#{stream_id}/follow"), 422)["error"]["fields"][
             "hostId"
           ]

    followed = json_response(post(viewer_conn, "/streams/#{stream_id}/follow"), 200)
    assert followed["following"] == true
    assert followed["followerCount"] == 1

    [live] = json_response(get(viewer_conn, "/me/following/streams"), 200)
    assert live["id"] == stream_id
    assert live["following"] == true

    watch = json_response(post(viewer_conn, "/streams/#{stream_id}/token"), 200)
    assert_voice_token(watch["token"], "stream-" <> stream_id, viewer, false)

    post_webhook(build_conn(), %{
      "event" => "participant_joined",
      "room" => %{"name" => "stream-" <> stream_id},
      "participant" => %{"identity" => viewer}
    })

    assert json_response(get(viewer_conn, "/streams/#{stream_id}"), 200)["viewers"] == 1

    assert json_response(post(build_conn(), "/voice/webhook", %{}), 401)["error"]["code"] ==
             "unauthorized"

    second =
      json_response(post(host_conn, "/guilds/#{guild}/streams", %{"title" => "Второй"}), 201)

    assert json_response(get(host_conn, "/streams/#{stream_id}"), 200)["status"] == "ended"

    assert json_response(post(viewer_conn, "/streams/#{stream_id}/token"), 422)["error"]["fields"][
             "status"
           ]

    post_webhook(build_conn(), %{
      "event" => "PARTICIPANT_LEFT",
      "room" => %{"name" => second["stream"]["room"]},
      "participant" => %{"identity" => host}
    })

    assert json_response(get(host_conn, "/streams/#{second["stream"]["id"]}"), 200)["status"] ==
             "ended"

    assert json_response(get(host_conn, "/guilds/#{guild}/streams/featured"), 200) == nil
  end

  defp assert_voice_token(token, room, user_id, publish?) do
    signer = Joken.Signer.create("HS256", Application.fetch_env!(:media, :livekit_api_secret))
    assert {:ok, claims} = Joken.verify(token, signer)
    assert claims["sub"] == user_id
    assert claims["iss"] == Application.fetch_env!(:media, :livekit_api_key)
    assert claims["video"]["room"] == room
    assert claims["video"]["roomJoin"] == true
    assert claims["video"]["canPublish"] == publish?
    assert claims["video"]["canSubscribe"] == true

    if publish? do
      assert "microphone" in claims["video"]["canPublishSources"]
      assert "screen_share" in claims["video"]["canPublishSources"]
      assert "screen_share_audio" in claims["video"]["canPublishSources"]
    else
      assert claims["video"]["canPublishSources"] == []
    end
  end

  defp post_webhook(conn, payload) do
    body = Jason.encode!(payload)
    secret = Application.fetch_env!(:media, :livekit_api_secret)
    key = Application.fetch_env!(:media, :livekit_api_key)
    digest = :crypto.hash(:sha256, body) |> Base.encode64()
    now = System.system_time(:second)

    {:ok, token, _} =
      Joken.generate_and_sign(
        %{},
        %{"iss" => key, "sha256" => digest, "nbf" => now, "exp" => now + 60},
        Joken.Signer.create("HS256", secret)
      )

    conn
    |> put_req_header("authorization", token)
    |> put_req_header("content-type", "application/json")
    |> post("/voice/webhook", body)
  end
end
