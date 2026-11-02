defmodule Auth.Accounts.EmailChallenge do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "email_challenges" do
    field :purpose, :string
    field :referral_code, :string
    field :email, :string
    field :code_hash, :string
    field :nickname, :string
    field :password_hash, :string
    field :user_id, :binary_id
    field :security_version, :integer
    field :expires_at, :utc_datetime_usec
    field :attempts, :integer, default: 0
    field :consumed_at, :utc_datetime_usec
    timestamps(type: :utc_datetime_usec, updated_at: false)
  end
end
