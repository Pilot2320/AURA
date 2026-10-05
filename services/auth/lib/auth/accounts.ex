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

      if token do
        token |> Ecto.Changeset.change(%{revoked_at: now}) |> Repo.update!()
        user = get_user!(token.user_id)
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

  defp hash(raw), do: :crypto.hash(:sha256, raw) |> Base.encode16(case: :lower)
end
