defmodule AuthWeb.SessionControllerTest do
  use AuthWeb.ConnCase, async: true

  test "регистрация подтверждается кодом, без кода войти нельзя", %{conn: conn} do
    conn =
      post(conn, "/auth/register", %{
        "email" => "anya@aura.gg",
        "password" => "password1",
        "nickname" => "anya"
      })

    assert %{"challengeId" => id, "purpose" => "register"} = json_response(conn, 202)

    conn =
      post(recycle(conn), "/auth/email/verify", %{
        "challengeId" => id,
        "code" => code_for("anya@aura.gg")
      })

    assert %{
             "accessToken" => token,
             "user" => %{"nickname" => "anya", "initials" => "AN", "presence" => "online"}
           } = json_response(conn, 200)

    assert is_binary(token)

    conn =
      post(recycle(conn), "/auth/login", %{
        "email" => "anya@aura.gg",
        "password" => "wrong-password"
      })

    assert %{"error" => %{"code" => "invalid_credentials"}} = json_response(conn, 401)
  end

  test "неверный код не открывает аккаунт", %{conn: conn} do
    conn =
      post(conn, "/auth/register", %{
        "email" => "bad@aura.gg",
        "password" => "password1",
        "nickname" => "badcode"
      })

    %{"challengeId" => id} = json_response(conn, 202)

    conn = post(recycle(conn), "/auth/email/verify", %{"challengeId" => id, "code" => "000000"})

    assert %{"error" => %{"fields" => %{"code" => [_]}}} = json_response(conn, 422)
  end

  test "занятая почта", %{conn: conn} do
    params = %{"email" => "taken@aura.gg", "password" => "password1", "nickname" => "taken"}
    conn = post(conn, "/auth/register", params)
    %{"challengeId" => id} = json_response(conn, 202)

    conn =
      post(recycle(conn), "/auth/email/verify", %{
        "challengeId" => id,
        "code" => code_for("taken@aura.gg")
      })

    assert json_response(conn, 200)

    conn = post(recycle(conn), "/auth/register", %{params | "nickname" => "taken2"})

    assert %{"error" => %{"code" => "validation_failed", "fields" => %{"email" => [_]}}} =
             json_response(conn, 422)
  end

  test "код при входе выключен, пока пользователь сам его не включит", %{conn: conn} do
    token = register(conn, "plain@aura.gg", "plain")

    conn =
      conn
      |> recycle()
      |> put_req_header("authorization", "Bearer " <> token)
      |> get("/auth/settings")

    assert %{"loginTwoFactor" => false} = json_response(conn, 200)

    conn =
      post(recycle(conn), "/auth/login", %{"email" => "plain@aura.gg", "password" => "password1"})

    assert %{"accessToken" => _} = json_response(conn, 200)
  end

  test "включённый код при входе спрашивает письмо", %{conn: conn} do
    token = register(conn, "guard@aura.gg", "guard")

    conn =
      conn
      |> recycle()
      |> put_req_header("authorization", "Bearer " <> token)
      |> patch("/auth/settings", %{"loginTwoFactor" => true})

    assert %{"loginTwoFactor" => true} = json_response(conn, 200)

    conn =
      post(recycle(conn), "/auth/login", %{"email" => "guard@aura.gg", "password" => "password1"})

    assert %{"challengeId" => id, "purpose" => "login"} = json_response(conn, 200)

    conn =
      post(recycle(conn), "/auth/email/verify", %{
        "challengeId" => id,
        "code" => code_for("guard@aura.gg")
      })

    assert %{"accessToken" => _} = json_response(conn, 200)
  end

  defp register(conn, email, nickname) do
    conn =
      post(conn, "/auth/register", %{
        "email" => email,
        "password" => "password1",
        "nickname" => nickname
      })

    %{"challengeId" => id} = json_response(conn, 202)

    conn =
      post(recycle(conn), "/auth/email/verify", %{
        "challengeId" => id,
        "code" => code_for(email)
      })

    %{"accessToken" => token} = json_response(conn, 200)
    token
  end

  defp code_for(email) do
    sent = Auth.MailBox.latest_to(email)
    [_, code] = Regex.run(~r/(\d{6})/, sent.html_body)
    code
  end
end
