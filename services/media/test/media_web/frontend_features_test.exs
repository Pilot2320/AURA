defmodule MediaWeb.FrontendFeaturesTest do
  use MediaWeb.ConnCase, async: true

  test "эфир без клана, подписка до эфира и после завершения", %{conn: conn} do
    host = Ecto.UUID.generate()
    follower = Ecto.UUID.generate()
    a = authed(conn, host, "Host")
    b = authed(build_conn(), follower, "Viewer")

    assert %{"following" => true, "followerCount" => 1} =
             json_response(post(b, "/users/#{host}/follow", %{}), 200)

    assert json_response(post(a, "/users/#{host}/follow", %{}), 422)
    assert [%{"userId" => ^follower}] = json_response(get(a, "/users/#{host}/followers"), 200)
    assert [%{"userId" => ^host, "live" => nil}] = json_response(get(b, "/me/following"), 200)

    assert %{
             "stream" => %{
               "id" => id,
               "guildId" => nil,
               "chatOpen" => true,
               "chatChannelId" => chat
             },
             "token" => token
           } =
             json_response(post(a, "/streams", %{title: "Без клана", category: "fps"}), 201)

    assert is_binary(chat) and is_binary(token)

    assert %{"stream" => %{"id" => ^id}} =
             json_response(post(b, "/streams/#{id}/token", %{}), 200)

    assert %{"live" => %{"id" => ^id}, "following" => true} =
             json_response(get(b, "/users/#{host}/stream-channel"), 200)

    assert json_response(post(b, "/streams/#{id}/end", %{}), 403)
    assert %{"status" => "ended"} = json_response(post(a, "/streams/#{id}/end", %{}), 200)
    assert [%{"userId" => ^host, "live" => nil}] = json_response(get(b, "/me/following"), 200)
    assert %{"following" => false} = json_response(delete(b, "/users/#{host}/follow"), 200)
    assert json_response(get(b, "/users/bad/stream-channel"), 404)
  end

  test "новый эфир завершает предыдущий и не берёт произвольный chatChannelId", %{conn: conn} do
    conn = authed(conn, Ecto.UUID.generate(), "Host")

    %{"stream" => %{"id" => first}} =
      json_response(post(conn, "/streams", %{title: "Первый"}), 201)

    arbitrary = Ecto.UUID.generate()

    %{"stream" => %{"id" => second, "chatChannelId" => chat}} =
      json_response(post(conn, "/streams", %{title: "Второй", chatChannelId: arbitrary}), 201)

    assert chat != arbitrary
    assert second != first
    assert %{"status" => "ended"} = json_response(get(conn, "/streams/#{first}"), 200)
  end

  test "audio/* принимается, MIME параметры удаляются, лимит 20 МБ", %{conn: conn} do
    conn = authed(conn, Ecto.UUID.generate())
    source = Path.join(System.tmp_dir!(), Ecto.UUID.generate())
    File.write!(source, "audio-data")
    on_exit(fn -> File.rm(source) end)

    for type <- ~w(audio/webm audio/ogg audio/mp4 audio/mpeg) do
      header =
        case type do
          "audio/webm" -> <<0x1A, 0x45, 0xDF, 0xA3, 0, 0, 0, 0>>
          "audio/ogg" -> "OggSdata"
          "audio/mp4" -> <<0, 0, 0, 16, "ftypisom">>
          "audio/mpeg" -> "ID3data"
        end

      File.write!(source, header)

      upload = %Plug.Upload{
        path: source,
        filename: "voice",
        content_type: type <> "; codecs=opus"
      }

      assert %{"kind" => "audio", "contentType" => ^type} =
               json_response(post(conn, "/media/uploads", %{file: upload}), 201)
    end

    File.write!(source, :binary.copy(<<0>>, 20_000_001))
    upload = %Plug.Upload{path: source, filename: "voice", content_type: "audio/webm"}
    assert json_response(post(conn, "/media/uploads", %{file: upload}), 422)
  end
end
