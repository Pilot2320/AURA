defmodule AuthWeb.AccountController do
  use AuthWeb, :controller

  action_fallback AuthWeb.FallbackController

  def password(conn, %{"current_password" => current, "new_password" => new}) do
    with :ok <-
           Auth.Accounts.change_password(
             conn.assigns.user_id,
             current,
             new,
             conn.req_cookies["aura_refresh"]
           ) do
      Auth.Events.publish_sessions_revoked(conn.assigns.user_id)
      send_resp(conn, 204, "")
    end
  end

  def password(conn, _) do
    AuraCommon.Error.send(conn, 422, "validation_failed", "Проверьте поля", %{
      currentPassword: ["Обязательное поле"],
      newPassword: ["Обязательное поле"]
    })
  end

  def email(conn, %{"email" => email, "password" => password}) do
    user = Auth.Accounts.get_user!(conn.assigns.user_id)

    with {:ok, challenge, code} <- Auth.Codes.start_email_change(user, email, password),
         :ok <- Auth.Mail.code(challenge.email, :email_change, code, user.nickname) do
      conn
      |> put_status(202)
      |> json(%{challengeId: challenge.id, purpose: challenge.purpose})
    end
  end

  def email(conn, _) do
    AuraCommon.Error.send(conn, 422, "validation_failed", "Проверьте поля", %{
      email: ["Обязательное поле"],
      password: ["Обязательное поле"]
    })
  end

  def logout_all(conn, _) do
    Auth.Accounts.revoke_others(conn.assigns.user_id, conn.req_cookies["aura_refresh"])
    Auth.Events.publish_sessions_revoked(conn.assigns.user_id)
    send_resp(conn, 204, "")
  end
end

defmodule AuthWeb.InternalController do
  use AuthWeb, :controller

  def password(conn, %{"id" => id, "password" => password}) do
    user = Auth.Repo.get(Auth.Accounts.User, id)

    cond do
      user && Argon2.verify_pass(password || "", user.password_hash) ->
        send_resp(conn, 204, "")

      user ->
        AuraCommon.Error.send(conn, 401, "invalid_credentials", "Неверная почта или пароль")

      true ->
        Argon2.no_user_verify()
        AuraCommon.Error.send(conn, 401, "invalid_credentials", "Неверная почта или пароль")
    end
  end

  def password(conn, _) do
    AuraCommon.Error.send(conn, 401, "invalid_credentials", "Неверная почта или пароль")
  end

  def delete(conn, %{"id" => id}) do
    Auth.Accounts.delete_user(id)
    send_resp(conn, 204, "")
  end
end
