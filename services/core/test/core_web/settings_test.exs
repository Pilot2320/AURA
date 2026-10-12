defmodule CoreWeb.SettingsTest do
  use CoreWeb.ConnCase, async: true

  test "профиль, гостевое приглашение, клан и турнир", %{conn: conn} do
    captain = Ecto.UUID.generate()
    member = Ecto.UUID.generate()
    third = Ecto.UUID.generate()
    conn = authed(conn, captain, "maxwell")
    assert %{"nickname" => "maxwell"} = json_response(get(conn, "/users/me"), 200)

    me =
      json_response(
        patch(conn, "/users/me", %{
          "bio" => "играю по вечерам",
          "color" => "#7b4dff",
          "avatarFileId" => nil
        }),
        200
      )

    assert me["bio"] == "играю по вечерам"
    assert me["color"] == "#7B4DFF"
    refute Map.has_key?(me, "avatarUrl")

    assert %{"error" => %{"fields" => %{"color" => [_]}}} =
             json_response(patch(conn, "/users/me", %{"color" => "#000000"}), 422)

    long = String.duplicate("я", 191)

    assert %{"error" => %{"fields" => %{"bio" => [_]}}} =
             json_response(patch(conn, "/users/me", %{"bio" => long}), 422)

    guild =
      json_response(
        post(conn, "/guilds", %{"name" => "Night Raid", "short" => "NR", "kind" => "clan"}),
        201
      )

    guild_id = guild["id"]

    updated =
      json_response(
        patch(conn, "/guilds/#{guild_id}", %{"name" => "Night Raid 2", "scene" => "gold"}),
        200
      )

    assert updated["name"] == "Night Raid 2"
    assert updated["scene"] == "gold"

    assert %{"error" => %{"code" => "captain_of_guild"}} =
             json_response(delete(conn, "/users/me", %{"password" => "password1"}), 409)

    invite =
      json_response(post(conn, "/guilds/#{guild_id}/invites"), 201)

    code = invite["code"]

    guest = json_response(get(build_conn(), "/invites/#{code}"), 200)
    assert guest["alreadyMember"] == false
    assert guest["guild"]["name"] == "Night Raid 2"
    assert guest["guild"]["scene"] == "gold"
    assert guest["channels"] == ["общий"]

    assert %{"error" => %{"code" => "invite_not_found"}} =
             json_response(get(build_conn(), "/invites/NOPE"), 404)

    member_conn = authed(build_conn(), member, "mira")
    assert %{"nickname" => "mira"} = json_response(get(member_conn, "/users/me"), 200)

    assert json_response(get(member_conn, "/invites/#{code}"), 200)["alreadyMember"] == false

    joined = json_response(post(member_conn, "/invites/#{code}/accept"), 200)
    assert joined["id"] == guild_id

    again = json_response(post(member_conn, "/invites/#{code}/accept"), 200)
    assert again["id"] == guild_id

    assert json_response(get(member_conn, "/invites/#{code}"), 200)["alreadyMember"] == true

    promoted =
      json_response(
        patch(conn, "/guilds/#{guild_id}/members/#{member}", %{"role" => "officer"}),
        200
      )

    assert promoted["role"] == "officer"
    assert promoted["nickname"] == "mira"

    channel =
      json_response(
        post(member_conn, "/guilds/#{guild_id}/channels", %{"name" => "лобби", "kind" => "text"}),
        201
      )

    assert response(
             delete(member_conn, "/guilds/#{guild_id}/channels/#{guild["defaultChannelId"]}"),
             204
           ) ==
             ""

    assert %{"error" => %{"code" => "conflict"}} =
             json_response(
               delete(member_conn, "/guilds/#{guild_id}/channels/#{channel["id"]}"),
               409
             )

    nick =
      json_response(
        patch(member_conn, "/guilds/#{guild_id}/members/me", %{"guildNickname" => "Мира"}),
        200
      )

    assert nick["guildNickname"] == "Мира"

    members = json_response(get(conn, "/guilds/#{guild_id}/members"), 200)
    mira = Enum.find(members, &(&1["id"] == member))
    assert mira["guildNickname"] == "Мира"

    starts = DateTime.utc_now() |> DateTime.add(3600, :second) |> DateTime.to_iso8601()

    tournament =
      json_response(
        post(conn, "/guilds/#{guild_id}/tournaments", %{
          "title" => "Вечерний кубок",
          "startsAt" => starts,
          "teamsMax" => 2,
          "prize" => "рамка"
        }),
        201
      )

    assert tournament["teamsRegistered"] == 0
    assert tournament["joined"] == false
    assert tournament["teamsMax"] == 2

    upcoming = json_response(get(member_conn, "/guilds/#{guild_id}/tournaments/upcoming"), 200)
    assert upcoming["id"] == tournament["id"]
    assert upcoming["joined"] == false

    first = json_response(post(member_conn, "/tournaments/#{tournament["id"]}/join"), 200)
    assert first["joined"] == true
    assert first["teamsRegistered"] == 1

    again_join = json_response(post(member_conn, "/tournaments/#{tournament["id"]}/join"), 200)
    assert again_join["joined"] == true
    assert again_join["teamsRegistered"] == 1

    captain_join = json_response(post(conn, "/tournaments/#{tournament["id"]}/join"), 200)
    assert captain_join["teamsRegistered"] == 2

    third_conn = authed(build_conn(), third, "lizzy")
    assert json_response(get(third_conn, "/users/me"), 200)["nickname"] == "lizzy"
    assert json_response(post(third_conn, "/invites/#{code}/accept"), 200)["id"] == guild_id

    assert %{"error" => %{"code" => "full"}} =
             json_response(post(third_conn, "/tournaments/#{tournament["id"]}/join"), 409)

    left = json_response(delete(member_conn, "/tournaments/#{tournament["id"]}/join"), 200)
    assert left["joined"] == false
    assert left["teamsRegistered"] == 1

    past = DateTime.utc_now() |> DateTime.add(-60, :second) |> DateTime.to_iso8601()

    assert %{"error" => %{"fields" => %{"startsAt" => [_]}}} =
             json_response(
               post(conn, "/guilds/#{guild_id}/tournaments", %{
                 "title" => "Прошедший",
                 "startsAt" => past,
                 "teamsMax" => 2,
                 "prize" => "нет"
               }),
               422
             )
  end
end
