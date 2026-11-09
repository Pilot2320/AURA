defmodule AuthWeb.PasswordResetTest do
  use AuthWeb.ConnCase, async: false

  import Ecto.Query
  alias Auth.{Accounts, Repo}
  alias Auth.Accounts.EmailChallenge

  @request "/auth/password/reset/request"
  @confirm "/auth/password/reset/confirm"
  @old "old-password-123"
  @new "new-password-123"

  defp user(verified \\ true) do
    id = System.unique_integer([:positive])

    {:ok, user} =
      Accounts.register(%{
        email: "reset-#{id}@example.test",
        nickname: "reset#{id}",
        password: @old
      })

    if verified,
      do: Repo.update!(Ecto.Changeset.change(user, email_verified_at: DateTime.utc_now())),
      else: user
  end

  defp reset_conn do
    <<a, b, c>> = <<:erlang.phash2(self(), 16_777_216)::24>>
    %{build_conn() | remote_ip: {127, a, b, c}}
  end

  defp request(email), do: json_response(post(reset_conn(), @request, %{email: email}), 202)

  defp confirm(id, code, password \\ @new) do
    post(reset_conn(), @confirm, %{challengeId: id, code: code, newPassword: password})
  end

  defp code_for(user) do
    mail = Auth.MailBox.await_to(user.email, "Восстановление пароля — AURA")
    [_, code] = Regex.run(~r/Код восстановления пароля AURA: ([0-9]{6})/, mail.text_body)
    assert mail.text_body =~ "10 минут"
    code
  end

  test "reset through email revokes old access and refresh, then ordinary login works" do
    user = user()
    {:ok, first} = Accounts.open_session(user)
    {:ok, second} = Accounts.open_session(user)
    %{"challengeId" => id, "resendAfter" => wait, "expiresAt" => expires} = request(user.email)
    assert wait in 1..60
    assert {:ok, _, 0} = DateTime.from_iso8601(expires)
    assert request(String.upcase(user.email))["challengeId"] == id
    code = code_for(user)

    refute Repo.get!(EmailChallenge, id).code_hash ==
             :crypto.hash(:sha256, code) |> Base.encode16(case: :lower)

    assert json_response(
             post(build_conn(), "/auth/email/verify", %{challengeId: id, code: code}),
             404
           )

    assert json_response(post(build_conn(), "/auth/email/resend", %{challengeId: id}), 404)
    assert json_response(confirm(id, code, "short"), 422)["error"]["fields"]["newPassword"]
    assert response(confirm(id, code), 204) == ""

    assert json_response(confirm(id, code, "different-password"), 422)["error"]["code"] ==
             "invalid_code"

    for %{access: token, raw: raw} <- [first, second] do
      old_access = put_req_header(build_conn(), "authorization", "Bearer " <> token)
      assert response(get(old_access, "/auth/settings"), 401)
      assert {:error, :unauthorized} = Accounts.rotate_refresh(raw)
    end

    assert response(post(build_conn(), "/auth/login", %{email: user.email, password: @old}), 401)

    assert json_response(
             post(build_conn(), "/auth/login", %{email: user.email, password: @new}),
             200
           )["accessToken"]

    notice = Auth.MailBox.await_to(user.email, "Пароль AURA изменён — AURA")
    refute notice.text_body =~ @new
    refute notice.text_body =~ code
  end

  test "unknown and unverified addresses have the same public flow and attempt cap" do
    unverified = user(false)

    for email <- [unverified.email, "unknown-#{Ecto.UUID.generate()}@example.test"] do
      %{"challengeId" => id} = body = request(email)
      assert Enum.sort(Map.keys(body)) == ~w(challengeId expiresAt resendAfter)
      refute Repo.get!(EmailChallenge, id).user_id
      assert Auth.MailBox.latest_to(email) == nil

      for _ <- 1..5 do
        assert json_response(confirm(id, "123456"), 422)["error"]["code"] == "invalid_code"
      end

      assert json_response(confirm(id, "123456"), 429)["error"]["code"] ==
               "reset_attempts_exhausted"

      for _ <- 1..4, do: assert(request(email)["challengeId"] == id)

      assert json_response(post(reset_conn(), @request, %{email: email}), 429)["error"]["code"] ==
               "rate_limited"
    end
  end

  test "expired codes, cross-purpose codes and resend preserve the security boundary" do
    user = user()
    %{"challengeId" => id} = request(user.email)
    code = code_for(user)
    now = DateTime.utc_now()

    Repo.update_all(from(c in EmailChallenge, where: c.id == ^id),
      set: [inserted_at: DateTime.add(now, -601), expires_at: DateTime.add(now, -1)]
    )

    assert json_response(confirm(id, code), 422)["error"]["code"] == "reset_code_expired"
    assert %{"challengeId" => new_id} = request(user.email)
    assert new_id != id
    assert json_response(confirm(id, code), 422)["error"]["code"] == "invalid_code"
    {:ok, login, login_code} = Auth.Codes.start_login(user)
    assert json_response(confirm(login.id, login_code), 422)["error"]["code"] == "invalid_code"
    assert {:ok, _, :login} = Auth.Codes.verify(login.id, login_code)
  end

  test "password reset leaves an active ban in place" do
    user = user()
    {:ok, _} = Accounts.ban(user.id, "test", nil)
    %{"challengeId" => id} = request(user.email)
    assert response(confirm(id, code_for(user)), 204) == ""
    assert Accounts.banned?(Accounts.get_user!(user.id))

    assert json_response(
             post(build_conn(), "/auth/login", %{email: user.email, password: @new}),
             403
           )["error"]["code"] == "banned"
  end
end
