defmodule AuthWeb.BanTest do
  use AuthWeb.ConnCase, async: true

  # #41: бан через внутренние ручки (их вызывает core после проверки прав)
  setup %{conn: conn} do
    {:ok, user} =
      Auth.Accounts.register(%{
        "email" => "banned@aura.gg",
        "password" => "password1",
        "nickname" => "banned"
      })

    %{conn: conn, user: user}
  end

  defp internal(conn), do: put_req_header(conn, "x-internal-token", "aura-dev-internal")

  defp login(conn) do
    post(conn, "/auth/login", %{"email" => "banned@aura.gg", "password" => "password1"})
  end

  test "без внутреннего токена — 401", %{conn: conn, user: user} do
    assert conn
           |> post("/internal/users/#{user.id}/ban", %{"reason" => "x"})
           |> json_response(401)
  end

  test "бан навсегда: вход 403 banned, старая сессия не продлевается; снять бан — вход снова есть",
       %{
         conn: conn,
         user: user
       } do
    raw = Auth.Accounts.issue_refresh(user)

    assert %{"banned" => true, "bannedUntil" => nil, "reason" => "Читы"} =
             conn
             |> internal()
             |> post("/internal/users/#{user.id}/ban", %{"reason" => " Читы ", "until" => nil})
             |> json_response(200)

    assert %{"error" => %{"code" => "banned", "message" => message}} =
             build_conn() |> login() |> json_response(403)

    assert message =~ "навсегда"
    assert message =~ "Читы"
    assert {:error, :unauthorized} = Auth.Accounts.rotate_refresh(raw)

    assert %{"banned" => false} =
             build_conn()
             |> internal()
             |> delete("/internal/users/#{user.id}/ban")
             |> json_response(200)

    assert %{"accessToken" => _} = build_conn() |> login() |> json_response(200)
  end

  test "бан на срок: до конца — 403, после — вход открыт", %{conn: conn, user: user} do
    # Как из браузера: Date.toISOString() — миллисекунды
    until =
      DateTime.utc_now()
      |> DateTime.add(1, :day)
      |> DateTime.truncate(:millisecond)
      |> DateTime.to_iso8601()

    assert %{"banned" => true, "bannedUntil" => _} =
             conn
             |> internal()
             |> post("/internal/users/#{user.id}/ban", %{
               "reason" => "Оскорбления",
               "until" => until
             })
             |> json_response(200)

    assert %{"error" => %{"code" => "banned"}} = build_conn() |> login() |> json_response(403)

    # Срок вышел
    Auth.Repo.get!(Auth.Accounts.User, user.id)
    |> Ecto.Changeset.change(%{banned_until: DateTime.add(DateTime.utc_now(), -60)})
    |> Auth.Repo.update!()

    assert %{"accessToken" => _} = build_conn() |> login() |> json_response(200)

    assert %{"banned" => false, "bannedUntil" => nil} =
             build_conn()
             |> internal()
             |> get("/internal/users/#{user.id}/ban")
             |> json_response(200)
  end

  test "неверный пароль у забаненного — 401, как у всех: бан не выдаёт аккаунт", %{user: user} do
    Auth.Accounts.ban(user.id, "x", nil)

    assert %{"error" => %{"code" => "invalid_credentials"}} =
             build_conn()
             |> post("/auth/login", %{"email" => "banned@aura.gg", "password" => "wrong-pass"})
             |> json_response(401)
  end

  test "проверка полей: срок в прошлом, пустая причина, чужой id", %{conn: conn, user: user} do
    past = DateTime.utc_now() |> DateTime.add(-1, :day) |> DateTime.to_iso8601()

    assert %{"error" => %{"fields" => %{"until" => [_]}}} =
             conn
             |> internal()
             |> post("/internal/users/#{user.id}/ban", %{"reason" => "x", "until" => past})
             |> json_response(422)

    assert %{"error" => %{"fields" => %{"reason" => [_]}}} =
             build_conn()
             |> internal()
             |> post("/internal/users/#{user.id}/ban", %{"reason" => "  "})
             |> json_response(422)

    assert build_conn()
           |> internal()
           |> post("/internal/users/#{Ecto.UUID.generate()}/ban", %{"reason" => "x"})
           |> json_response(404)
  end
end
