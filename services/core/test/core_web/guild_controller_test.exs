defmodule CoreWeb.GuildControllerTest do
  use CoreWeb.ConnCase, async: true

  test "без токена список серверов закрыт", %{conn: conn} do
    assert %{"error" => %{"code" => "unauthorized"}} = json_response(get(conn, "/guilds"), 401)
  end

  test "создание сервера и канала", %{conn: conn} do
    user_id = Ecto.UUID.generate()
    conn = authed(conn, user_id, "maxwell")

    assert %{"nickname" => "maxwell", "initials" => "MX"} =
             json_response(get(conn, "/users/me"), 200)

    conn =
      post(conn, "/guilds", %{"name" => "Night Raid", "short" => "NR", "kind" => "clan"})

    assert %{"id" => guild_id, "defaultChannelId" => channel_id, "membersTotal" => 1} =
             json_response(conn, 201)

    assert is_binary(channel_id)

    assert [%{"id" => ^guild_id}] = json_response(get(conn, "/guilds"), 200)

    conn =
      post(conn, "/guilds/#{guild_id}/channels", %{"name" => "поиск-тиммейтов", "kind" => "text"})

    assert %{"name" => "поиск-тиммейтов", "kind" => "text"} = json_response(conn, 201)

    stranger = authed(build_conn(), Ecto.UUID.generate(), "lizzy")

    assert %{"error" => %{"code" => "not_found"}} =
             json_response(
               post(stranger, "/guilds/#{guild_id}/channels", %{"name" => "чужой"}),
               404
             )
  end
end
