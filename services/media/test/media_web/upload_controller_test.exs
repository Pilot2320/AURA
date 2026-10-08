defmodule MediaWeb.UploadControllerTest do
  use MediaWeb.ConnCase, async: true

  @png <<137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8,
         6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 13, 73, 68, 65, 84, 120, 156, 99, 0, 1, 0, 0, 5,
         0, 1, 13, 10, 45, 180, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130>>

  test "без токена загрузка закрыта", %{conn: conn} do
    assert %{"error" => %{"code" => "unauthorized"}} =
             json_response(post(conn, "/media/uploads", %{}), 401)
  end

  test "фото сохраняется, голос пока не готов", %{conn: conn} do
    path = Path.join(System.tmp_dir!(), "aura-test-#{System.unique_integer([:positive])}.png")
    File.write!(path, @png)
    on_exit(fn -> File.rm(path) end)

    conn = authed(conn, Ecto.UUID.generate(), "maxwell")

    upload = %Plug.Upload{path: path, filename: "shot.png", content_type: "image/png"}
    conn = post(conn, "/media/uploads", %{file: upload})

    assert %{"kind" => "image", "url" => "/api/media/files/" <> id, "name" => "shot.png"} =
             json_response(conn, 201)

    assert get_resp_header(get(build_conn(), "/media/files/#{id}"), "content-type") |> hd() =~
             "image/png"

    assert response(get(conn, "/voice/current"), 200) == "null"

    assert %{"error" => %{"code" => "not_ready"}} =
             json_response(post(conn, "/voice/token", %{"channelId" => "x"}), 501)
  end
end
