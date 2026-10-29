defmodule CoreWeb.AdminTest do
  # async: false — список команды (AURA_TEAM) общий для всего приложения
  use CoreWeb.ConnCase, async: false

  # #41: модерация только для разработчиков, каждое действие — в журнал
  setup %{conn: conn} do
    admin_id = Ecto.UUID.generate()
    player_id = Ecto.UUID.generate()
    officer_id = Ecto.UUID.generate()

    previous = Application.get_env(:core, :team_json)
    Application.put_env(:core, :team_json, Jason.encode!(%{admin_id => ["lead"]}))
    on_exit(fn -> Application.put_env(:core, :team_json, previous) end)

    admin = authed(conn, admin_id, "dev_admin")
    player = authed(build_conn(), player_id, "Cheater")
    officer = authed(build_conn(), officer_id, "officer_o")
    for x <- [admin, player, officer], do: json_response(get(x, "/users/me"), 200)

    %{
      admin: admin,
      player: player,
      officer: officer,
      ids: %{admin: admin_id, player: player_id, officer: officer_id}
    }
  end

  test "обычный игрок получает 403 на /admin/*", %{player: player, ids: ids} do
    assert %{"error" => %{"code" => "forbidden"}} =
             player |> get("/admin/users?nickname=dev_admin") |> json_response(403)

    assert player
           |> post("/admin/users/#{ids.admin}/ban", %{"reason" => "x"})
           |> json_response(403)

    assert player |> get("/admin/actions") |> json_response(403)
  end

  test "без входа — 401", %{ids: ids} do
    assert build_conn() |> delete("/admin/users/#{ids.player}") |> json_response(401)
  end

  test "найти по точному нику, забанить, снять бан; всё в журнале", %{admin: admin, ids: ids} do
    assert %{"id" => id, "banned" => false} =
             admin |> get("/admin/users?nickname=cheater") |> json_response(200)

    assert id == ids.player
    assert admin |> get("/admin/users?nickname=cheat") |> json_response(404)

    # Как из браузера: Date.toISOString() — миллисекунды
    until =
      DateTime.utc_now()
      |> DateTime.add(7, :day)
      |> DateTime.truncate(:millisecond)
      |> DateTime.to_iso8601()

    assert %{"banned" => true, "banReason" => "Читы"} =
             admin
             |> post("/admin/users/#{ids.player}/ban", %{"reason" => "Читы", "until" => until})
             |> json_response(200)

    # Его ещё живой токен больше не пускает
    assert AuraCommon.Banned.banned?(ids.player)
    assert authed(build_conn(), ids.player, "Cheater") |> get("/users/me") |> json_response(401)

    assert %{"banned" => false} =
             admin |> delete("/admin/users/#{ids.player}/ban") |> json_response(200)

    refute AuraCommon.Banned.banned?(ids.player)

    assert [
             %{"action" => "unban", "actor" => %{"nickname" => "dev_admin"}},
             %{
               "action" => "ban",
               "reason" => "Читы",
               "until" => _,
               "target" => %{"nickname" => "Cheater"}
             }
           ] = admin |> get("/admin/actions") |> json_response(200)
  end

  test "себя и разработчика не забанить; причина обязательна", %{admin: admin, ids: ids} do
    assert admin
           |> post("/admin/users/#{ids.admin}/ban", %{"reason" => "x"})
           |> json_response(403)

    assert %{"error" => %{"fields" => %{"reason" => [_]}}} =
             admin
             |> post("/admin/users/#{ids.player}/ban", %{"reason" => " "})
             |> json_response(422)

    assert %{"error" => %{"fields" => %{"until" => [_]}}} =
             admin
             |> post("/admin/users/#{ids.player}/ban", %{
               "reason" => "x",
               "until" => "2020-01-01T00:00:00Z"
             })
             |> json_response(422)

    assert admin
           |> post("/admin/users/#{Ecto.UUID.generate()}/ban", %{"reason" => "x"})
           |> json_response(404)
  end

  test "удаление капитана: клан с офицером переходит ему, без офицеров — удаляется", %{
    admin: admin,
    player: player,
    officer: officer,
    ids: ids
  } do
    clan = fn name ->
      %{"id" => id} =
        player
        |> post("/guilds", %{"name" => name, "short" => "CL", "kind" => "clan"})
        |> json_response(201)

      id
    end

    with_officer = clan.("With Officer")
    alone = clan.("Alone")

    %{"code" => code} =
      player |> post("/guilds/#{with_officer}/invites", %{}) |> json_response(201)

    json_response(post(officer, "/invites/#{code}/accept", %{}), 200)

    player
    |> patch("/guilds/#{with_officer}/members/#{ids.officer}", %{"role" => "officer"})
    |> json_response(200)

    assert admin
           |> delete("/admin/users/#{ids.player}", %{"reason" => "Мошенничество"})
           |> response(204)

    assert [%{"id" => ^with_officer}] = officer |> get("/guilds") |> json_response(200)
    assert %Core.Guilds.Guild{owner_id: owner} = Core.Repo.get(Core.Guilds.Guild, with_officer)
    assert owner == ids.officer
    refute Core.Repo.get(Core.Guilds.Guild, alone)
    assert admin |> get("/users/#{ids.player}") |> json_response(404)

    assert [
             %{
               "action" => "delete",
               "reason" => "Мошенничество",
               "target" => %{"nickname" => "Cheater"}
             }
           ] =
             admin |> get("/admin/actions") |> json_response(200)
  end
end
