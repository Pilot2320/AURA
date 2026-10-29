defmodule CoreWeb.UsersPrivacyTest do
  use CoreWeb.ConnCase, async: true

  # #41: GET /users — только знакомые; незнакомого можно найти по id или по точному нику
  setup %{conn: conn} do
    a_id = Ecto.UUID.generate()
    b_id = Ecto.UUID.generate()
    c_id = Ecto.UUID.generate()
    a = authed(conn, a_id, "captain_a")
    b = authed(build_conn(), b_id, "member_b")
    c = authed(build_conn(), c_id, "Stranger_C")

    # Профили появляются при первом /users/me
    for x <- [a, b, c], do: json_response(get(x, "/users/me"), 200)

    %{"id" => guild_id} =
      json_response(
        post(a, "/guilds", %{"name" => "Night Raid", "short" => "NR", "kind" => "clan"}),
        201
      )

    %{"code" => code} = json_response(post(a, "/guilds/#{guild_id}/invites", %{}), 201)
    json_response(post(b, "/invites/#{code}/accept", %{}), 200)

    %{a: a, c: c, ids: %{a: a_id, b: b_id, c: c_id}}
  end

  test "в списке — я и участники моего клана, посторонних нет", %{a: a, ids: ids} do
    listed = a |> get("/users") |> json_response(200) |> Enum.map(& &1["id"]) |> MapSet.new()
    assert MapSet.equal?(listed, MapSet.new([ids.a, ids.b]))
  end

  test "посторонний не видит нас в своём списке", %{c: c, ids: ids} do
    assert [%{"id" => id}] = c |> get("/users") |> json_response(200)
    assert id == ids.c
  end

  test "игрок по id и по точному нику (без учёта регистра)", %{a: a, ids: ids} do
    assert %{"nickname" => "Stranger_C"} = a |> get("/users/#{ids.c}") |> json_response(200)
    assert %{"id" => id} = a |> get("/users/by-nickname/stranger_c") |> json_response(200)
    assert id == ids.c
    assert a |> get("/users/by-nickname/stranger") |> json_response(404)
    assert a |> get("/users/#{Ecto.UUID.generate()}") |> json_response(404)
    assert a |> get("/users/not-an-id") |> json_response(404)
  end
end
