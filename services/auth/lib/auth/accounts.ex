defmodule Auth.Accounts do
  @moduledoc "Регистрация, вход и ротация refresh-токена."

  import Ecto.Query
  alias Auth.Accounts.{RefreshToken, User}
  alias Auth.Repo

  @refresh_days 30

  def register(attrs) do
    %User{}
    |> User.registration_changeset(attrs)
    |> Repo.insert()
  end

  def authenticate(email, password) do
    user = Repo.get_by(User, email: email || "")

    cond do
      user && Argon2.verify_pass(password || "", user.password_hash) ->
        {:ok, user}

      user ->
        {:error, :invalid_credentials}

      true ->
        Argon2.no_user_verify()
        {:error, :invalid_credentials}
    end
  end

  def get_user!(id), do: Repo.get!(User, id)

  def set_login_two_factor(user_id, enabled) when is_boolean(enabled) do
    user = get_user!(user_id)

    user
    |> Ecto.Changeset.change(%{login_two_factor: enabled})
    |> Repo.update()
    |> case do
      {:ok, user} ->
        if enabled, do: Auth.Notices.login_codes_enabled(user.email)
        {:ok, user}

      other ->
        other
    end
  end

  def issue_refresh(user) do
    raw = :crypto.strong_rand_bytes(32) |> Base.url_encode64(padding: false)
    now = DateTime.utc_now()

    %RefreshToken{}
    |> Ecto.Changeset.change(%{
      user_id: user.id,
      token_hash: hash(raw),
      expires_at: DateTime.add(now, @refresh_days, :day)
    })
    |> Repo.insert!()

    raw
  end

  def rotate_refresh(raw) when is_binary(raw) do
    now = DateTime.utc_now()

    Repo.transaction(fn ->
      token =
        RefreshToken
        |> where([t], t.token_hash == ^hash(raw) and is_nil(t.revoked_at) and t.expires_at > ^now)
        |> lock("FOR UPDATE")
        |> Repo.one()

      user = token && get_user!(token.user_id)

      if user && !banned?(user) do
        token |> Ecto.Changeset.change(%{revoked_at: now}) |> Repo.update!()
        {user, issue_refresh(user)}
      else
        Repo.rollback(:invalid)
      end
    end)
    |> case do
      {:ok, result} -> {:ok, result}
      {:error, :invalid} -> {:error, :unauthorized}
    end
  end

  def rotate_refresh(_), do: {:error, :unauthorized}

  def revoke_refresh(raw) when is_binary(raw) do
    now = DateTime.utc_now()

    RefreshToken
    |> where([t], t.token_hash == ^hash(raw) and is_nil(t.revoked_at))
    |> Repo.update_all(set: [revoked_at: now])

    :ok
  end

  def revoke_refresh(_), do: :ok

  def change_password(user_id, current, new_password, except_raw) do
    user = get_user!(user_id)

    cond do
      not is_binary(new_password) or String.length(new_password) < 8 ->
        {:error, password_changeset()}

      not Argon2.verify_pass(current || "", user.password_hash) ->
        {:error, :invalid_credentials}

      true ->
        user
        |> Ecto.Changeset.change(%{password_hash: Argon2.hash_pwd_salt(new_password)})
        |> Repo.update!()

        revoke_others(user_id, except_raw)
        :ok
    end
  end

  def revoke_others(user_id, except_raw) do
    now = DateTime.utc_now() |> DateTime.truncate(:microsecond)
    except = if is_binary(except_raw) and except_raw != "", do: hash(except_raw), else: nil

    query = from t in RefreshToken, where: t.user_id == ^user_id and is_nil(t.revoked_at)
    query = if except, do: from(t in query, where: t.token_hash != ^except), else: query
    Repo.update_all(query, set: [revoked_at: now])
    :ok
  end

  @doc "Бан действует: есть banned_at и срок не вышел (nil — навсегда)"
  def banned?(%User{banned_at: nil}), do: false
  def banned?(%User{banned_until: nil}), do: true

  def banned?(%User{banned_until: until}),
    do: DateTime.compare(until, DateTime.utc_now()) == :gt

  @doc "Бан (#41): все refresh-сессии отзываются, сокеты закрываются, войти нельзя до конца срока"
  def ban(id, reason, until) do
    case Repo.get(User, id) do
      nil ->
        {:error, :not_found}

      user ->
        user =
          user
          |> Ecto.Changeset.change(%{
            banned_at: DateTime.utc_now(),
            banned_until: until,
            ban_reason: reason
          })
          |> Repo.update!()

        revoke_others(id, nil)
        Auth.Events.publish_banned(user)
        Auth.Events.publish_sessions_revoked(id)
        {:ok, user}
    end
  end

  def unban(id) do
    case Repo.get(User, id) do
      nil ->
        {:error, :not_found}

      user ->
        user =
          user
          |> Ecto.Changeset.change(%{banned_at: nil, banned_until: nil, ban_reason: nil})
          |> Repo.update!()

        Auth.Events.publish_unbanned(id)
        {:ok, user}
    end
  end

  def delete_user(id) do
    if user = Repo.get(User, id), do: Repo.delete!(user)
    :ok
  end

  def apply_nickname(id, nickname) when is_binary(nickname) do
    case Repo.get(User, id) do
      nil ->
        :ok

      %{nickname: ^nickname} ->
        :ok

      user ->
        user
        |> Ecto.Changeset.change(%{nickname: nickname})
        |> Ecto.Changeset.unique_constraint(:nickname, message: "Этот ник уже занят")
        |> Repo.update()
        |> case do
          {:ok, _} -> :ok
          {:error, reason} -> {:error, reason}
        end
    end
  end

  def apply_nickname(_, _), do: :ok

  defp password_changeset do
    %User{}
    |> Ecto.Changeset.change()
    |> Ecto.Changeset.add_error(:new_password, "Не короче 8 символов")
  end

  defp hash(raw), do: :crypto.hash(:sha256, raw) |> Base.encode16(case: :lower)
end
