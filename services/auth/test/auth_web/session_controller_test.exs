defmodule AuthWeb.SessionControllerTest do
  use AuthWeb.ConnCase, async: true

  test "регистрация и вход", %{conn: conn} do
    conn =
      post(conn, "/auth/register", %{
        "email" => "anya@aura.gg",
        "password" => "password1",
        "nickname" => "anya"
      })

    assert %{
             "accessToken" => token,
             "user" => %{"nickname" => "anya", "initials" => "AN", "presence" => "online"}
           } = json_response(conn, 201)

    assert is_binary(token)

    conn =
      post(recycle(conn), "/auth/login", %{
        "email" => "anya@aura.gg",
        "password" => "wrong-password"
      })

    assert %{"error" => %{"code" => "invalid_credentials"}} = json_response(conn, 401)
  end

  test "занятая почта", %{conn: conn} do
    params = %{"email" => "taken@aura.gg", "password" => "password1", "nickname" => "taken"}
    assert json_response(post(conn, "/auth/register", params), 201)

    conn = post(recycle(conn), "/auth/register", %{params | "nickname" => "taken2"})

    assert %{"error" => %{"code" => "validation_failed", "fields" => %{"email" => [_]}}} =
             json_response(conn, 422)
  end
end
