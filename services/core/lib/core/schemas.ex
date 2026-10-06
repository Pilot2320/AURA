defmodule Core.Accounts.Profile do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: false}
  schema "profiles" do
    field :email, :string
    field :nickname, :string
    timestamps(type: :utc_datetime_usec)
  end
end

defmodule Core.Guilds.Guild do
  use Ecto.Schema
  import Ecto.Changeset

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "guilds" do
    field :name, :string
    field :short, :string
    field :kind, :string
    field :owner_id, :binary_id
    timestamps(type: :utc_datetime_usec)
  end

  def changeset(guild, attrs) do
    guild
    |> cast(attrs, [:name, :short, :kind])
    |> validate_required([:name, :short, :kind], message: "Обязательное поле")
    |> update_change(:name, &String.trim/1)
    |> update_change(:short, &String.trim/1)
    |> validate_length(:name, min: 2, max: 40, message: "От 2 до 40 символов")
    |> validate_length(:short, min: 1, max: 4, message: "До 4 символов")
    |> validate_inclusion(:kind, ~w(clan community), message: "clan или community")
  end
end

defmodule Core.Guilds.Membership do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "memberships" do
    field :guild_id, :binary_id
    field :user_id, :binary_id
    field :role, :string
    timestamps(type: :utc_datetime_usec)
  end
end

defmodule Core.Channels.Channel do
  use Ecto.Schema
  import Ecto.Changeset

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "channels" do
    field :guild_id, :binary_id
    field :name, :string
    field :topic, :string
    field :kind, :string, default: "text"
    timestamps(type: :utc_datetime_usec)
  end

  def changeset(channel, attrs) do
    channel
    |> cast(attrs, [:name, :topic, :kind])
    |> validate_required([:name], message: "Обязательное поле")
    |> update_change(:name, &String.trim/1)
    |> validate_length(:name, min: 2, max: 40, message: "От 2 до 40 символов")
    |> validate_inclusion(:kind, ~w(text voice stream), message: "text, voice или stream")
  end
end

defmodule Core.Invites.Invite do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "invites" do
    field :guild_id, :binary_id
    field :code, :string
    field :created_by, :binary_id
    field :expires_at, :utc_datetime_usec
    timestamps(type: :utc_datetime_usec, updated_at: false)
  end
end

defmodule Core.Relationships.Relationship do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "relationships" do
    field :requester_id, :binary_id
    field :addressee_id, :binary_id
    field :status, :string, default: "pending"
    timestamps(type: :utc_datetime_usec)
  end
end
