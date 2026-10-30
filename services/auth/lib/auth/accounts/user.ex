defmodule Auth.Accounts.User do
  use Ecto.Schema
  import Ecto.Changeset

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "users" do
    field :email, :string
    field :referral_code, :string
    field :nickname, :string
    field :password, :string, virtual: true
    field :password_hash, :string
    field :email_verified_at, :utc_datetime_usec
    field :login_two_factor, :boolean, default: false
    field :banned_at, :utc_datetime_usec
    field :banned_until, :utc_datetime_usec
    field :ban_reason, :string
    timestamps(type: :utc_datetime_usec)
  end

  def registration_changeset(user, attrs) do
    user
    |> cast(attrs, [:email, :nickname, :password, :referral_code])
    |> validate_format(:referral_code, ~r/^[a-zA-Z0-9_-]{24}$/,
      message: "Некорректное приглашение"
    )
    |> validate_required([:email, :nickname, :password], message: "Обязательное поле")
    |> update_change(:email, &String.trim/1)
    |> update_change(:nickname, &String.trim/1)
    |> validate_format(:email, ~r/^[^\s]+@[^\s]+\.[^\s]+$/u, message: "Похоже, это не почта")
    |> validate_length(:nickname, min: 3, max: 32, message: "От 3 до 32 символов")
    |> validate_format(:nickname, ~r/^[\p{L}\p{N}_-]+$/u, message: "Только буквы, цифры, _ и -")
    |> validate_length(:password, min: 8, message: "Не короче 8 символов")
    |> unique_constraint(:email, message: "Эта почта уже занята")
    |> unique_constraint(:nickname, message: "Этот ник уже занят")
    |> hash_password()
  end

  defp hash_password(%{valid?: true, changes: %{password: password}} = changeset) do
    put_change(changeset, :password_hash, Argon2.hash_pwd_salt(password))
  end

  defp hash_password(changeset), do: changeset
end
