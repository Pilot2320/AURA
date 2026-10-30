defmodule AuthWeb.SessionRevocationTest do
  use AuthWeb.ConnCase, async: true

  setup do
    {:ok, user} =
      Auth.Accounts.register(%{
        "email" => "session@aura.gg",
        "nickname" => "session",
        "password" => "password1"
      })

    %{user: user}
  end

  defp request(token), do: build_conn() |> put_req_header("authorization", "Bearer " <> token)

  test "refresh сохраняет сессию, выход отзывает уже выданный access", %{user: user} do
    raw = Auth.Accounts.issue_refresh(user)
    sid = Auth.Sessions.id_for(raw)
    {:ok, token} = Auth.Token.issue(user, sid)
    assert json_response(get(request(token), "/auth/settings"), 200)
    assert {:ok, {_, next}} = Auth.Accounts.rotate_refresh(raw)
    assert next != raw and Auth.Sessions.id_for(next) == sid
    Auth.Accounts.revoke_refresh(next)
    refute Auth.Sessions.active?(user.id, sid)
    assert json_response(get(request(token), "/auth/settings"), 401)
    assert {:error, :unauthorized} = Auth.Accounts.rotate_refresh(next)
  end

  test "выход с других устройств оставляет текущую сессию", %{user: user} do
    keep = Auth.Accounts.issue_refresh(user)
    other = Auth.Accounts.issue_refresh(user)
    Auth.Accounts.revoke_others(user.id, keep)
    assert Auth.Sessions.active?(user.id, Auth.Sessions.id_for(keep))
    refute Auth.Sessions.active?(user.id, Auth.Sessions.id_for(other))
  end

  test "чужая сессия, бан и access без sid не открывают доступ", %{user: user} do
    sid = Auth.Sessions.id_for(Auth.Accounts.issue_refresh(user))
    refute Auth.Sessions.active?(Ecto.UUID.generate(), sid)
    {:ok, token} = Auth.Token.issue(user, sid)
    Auth.Accounts.ban(user.id, "test", nil)
    assert json_response(get(request(token), "/auth/settings"), 401)

    {:ok, legacy, _} =
      Joken.generate_and_sign(Auth.Token.token_config(), %{"sub" => user.id}, Auth.Keys.signer())

    assert json_response(get(request(legacy), "/auth/settings"), 401)
  end
end
