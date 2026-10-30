defmodule Auth.Accounts.RefreshToken do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "refresh_tokens" do
    field :user_id, :binary_id
    field :session_id, :binary_id
    field :token_hash, :string
    field :expires_at, :utc_datetime_usec
    field :revoked_at, :utc_datetime_usec
    timestamps(type: :utc_datetime_usec, updated_at: false)
  end
end
