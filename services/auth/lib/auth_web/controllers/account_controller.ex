defmodule AuthWeb.AccountController do
  use AuthWeb, :controller

  action_fallback AuthWeb.FallbackController

  def password(conn, %{"current_password" => current, "new_password" => new}) do
    with :ok <-
           Auth.Accounts.change_password(
             conn.assigns.user_id,
             current,
             new,
             {:session, conn.assigns.session_id}
           ) do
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

    with {:ok, challenge, code} <-
           Auth.Codes.start_email_change(user, email, password, conn.assigns.session_id),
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
    Auth.Accounts.revoke_others(conn.assigns.user_id, {:session, conn.assigns.session_id})
    send_resp(conn, 204, "")
  end
end

defmodule AuthWeb.InternalController do
  use AuthWeb, :controller

  def password(conn, %{"id" => id, "password" => password})
      when is_binary(password) and byte_size(password) <= 1024 do
    result =
      Auth.RateLimit.password_work(fn ->
        user = Auth.Repo.get(Auth.Accounts.User, id)

        cond do
          user && Argon2.verify_pass(password, user.password_hash) ->
            send_resp(conn, 204, "")

          user ->
            AuraCommon.Error.send(conn, 401, "invalid_credentials", "Неверная почта или пароль")

          true ->
            Argon2.no_user_verify()
            AuraCommon.Error.send(conn, 401, "invalid_credentials", "Неверная почта или пароль")
        end
      end)

    case result do
      {:error, :rate_limited} -> AuraCommon.Error.fallback(conn, {:error, :rate_limited})
      response -> response
    end
  end

  def password(conn, _) do
    AuraCommon.Error.send(conn, 401, "invalid_credentials", "Неверная почта или пароль")
  end

  def delete(conn, %{"id" => id}) do
    Auth.Accounts.delete_user(id)
    send_resp(conn, 204, "")
  end

  # Бан (#41). Права (разработчик AURA) проверяет core — сюда приходят только с внутренним токеном
  def ban_status(conn, %{"id" => id}) do
    case uuid(id) && Auth.Repo.get(Auth.Accounts.User, id) do
      %Auth.Accounts.User{} = user -> json(conn, ban_json(user))
      _ -> AuraCommon.Error.send(conn, 404, "not_found", "Не найдено")
    end
  end

  def ban(conn, %{"id" => id} = params) do
    with {:ok, until} <- parse_until(params["until"]),
         {:ok, reason} <- parse_reason(params["reason"]),
         id when is_binary(id) <- uuid(id),
         {:ok, user} <- Auth.Accounts.ban(id, reason, until) do
      json(conn, ban_json(user))
    else
      {:error, field, message} ->
        AuraCommon.Error.send(conn, 422, "validation_failed", "Проверьте поля", %{
          field => [message]
        })

      _ ->
        AuraCommon.Error.send(conn, 404, "not_found", "Не найдено")
    end
  end

  def unban(conn, %{"id" => id}) do
    case uuid(id) && Auth.Accounts.unban(id) do
      {:ok, user} -> json(conn, ban_json(user))
      _ -> AuraCommon.Error.send(conn, 404, "not_found", "Не найдено")
    end
  end

  defp ban_json(user) do
    banned = Auth.Accounts.banned?(user)

    %{
      banned: banned,
      bannedUntil: if(banned && user.banned_until, do: DateTime.to_iso8601(user.banned_until)),
      reason: if(banned, do: user.ban_reason)
    }
  end

  # until: ISO 8601 в будущем или null — навсегда
  defp parse_until(nil), do: {:ok, nil}

  defp parse_until(value) when is_binary(value) do
    with {:ok, at, _} <- DateTime.from_iso8601(value),
         :gt <- DateTime.compare(at, DateTime.utc_now()) do
      # Браузер присылает миллисекунды (…:11.659Z), поле хранит микросекунды — точность приводим к 6 знакам
      {:ok, %{at | microsecond: {elem(at.microsecond, 0), 6}}}
    else
      _ -> {:error, :until, "Дата в будущем или null — навсегда"}
    end
  end

  defp parse_until(_), do: {:error, :until, "Дата в будущем или null — навсегда"}

  defp parse_reason(value) when is_binary(value) do
    reason = String.trim(value)

    if reason != "" and String.length(reason) <= 500,
      do: {:ok, reason},
      else: {:error, :reason, "От 1 до 500 символов"}
  end

  defp parse_reason(_), do: {:error, :reason, "От 1 до 500 символов"}

  defp uuid(id) do
    case Ecto.UUID.cast(id) do
      {:ok, id} -> id
      _ -> nil
    end
  end
end
