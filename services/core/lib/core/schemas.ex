defmodule Core.Accounts.Profile do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: false}
  schema "profiles" do
    field :email, :string
    field :nickname, :string
    field :color, :string
    field :bio, :string
    field :look, :map
    field :avatar_file_id, :binary_id
    field :banner_file_id, :binary_id
    timestamps(type: :utc_datetime_usec)
  end
end

defmodule Core.Accounts.DeletedUser do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: false}
  schema "deleted_users" do
    timestamps(type: :utc_datetime_usec, updated_at: false)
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
    field :scene, :string
    field :icon_file_id, :binary_id
    field :banner_file_id, :binary_id
    field :owner_id, :binary_id
    timestamps(type: :utc_datetime_usec)
  end

  @scenes ~w(violet pink teal gold indigo)

  def changeset(guild, attrs) do
    guild
    |> cast(attrs, [:name, :short, :kind, :scene])
    |> validate_required([:name, :short, :kind], message: "Обязательное поле")
    |> update_change(:name, &String.trim/1)
    |> update_change(:short, &String.trim/1)
    |> validate_length(:name, min: 2, max: 40, message: "От 2 до 40 символов")
    |> validate_length(:short, min: 1, max: 4, message: "До 4 символов")
    |> validate_inclusion(:kind, ~w(clan community), message: "clan или community")
    |> validate_scene()
  end

  defp validate_scene(changeset) do
    if get_change(changeset, :scene) do
      validate_inclusion(changeset, :scene, @scenes,
        message: "violet, pink, teal, gold или indigo"
      )
    else
      changeset
    end
  end
end

defmodule Core.Guilds.Membership do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "memberships" do
    field :guild_id, :binary_id
    field :user_id, :binary_id
    field :role, :string
    field :guild_nickname, :string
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

  def update_changeset(channel, attrs) do
    channel
    |> cast(attrs, [:name, :topic])
    |> validate_required([:name], message: "Обязательное поле")
    |> update_change(:name, &String.trim/1)
    |> validate_length(:name, min: 2, max: 40, message: "От 2 до 40 символов")
  end
end

defmodule Core.Invites.Invite do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "invites" do
    field :guild_id, :binary_id
    field :code, :string
    field :created_by, :binary_id
    field :uses, :integer, default: 0
    field :expires_at, :utc_datetime_usec
    timestamps(type: :utc_datetime_usec, updated_at: false)
  end
end

defmodule Core.Tournaments.Tournament do
  use Ecto.Schema
  import Ecto.Changeset

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "tournaments" do
    field :status, :string, default: "scheduled"
    field :winner, :string
    field :guild_id, :binary_id
    field :title, :string
    field :starts_at, :utc_datetime_usec
    field :teams_max, :integer
    field :prize, :string
    field :creator_id, :binary_id
    field :auron_prize, :integer, default: 0
    field :prize_sponsored, :boolean, default: false
    field :winner_user_id, :binary_id
    timestamps(type: :utc_datetime_usec)
  end

  def changeset(tournament, attrs) do
    tournament
    |> cast(attrs, [:title, :starts_at, :teams_max, :prize])
    |> validate_required([:title, :starts_at, :teams_max, :prize], message: "Обязательное поле")
    |> update_change(:title, &String.trim/1)
    |> update_change(:prize, &String.trim/1)
    |> validate_length(:title, min: 3, max: 60, message: "От 3 до 60 символов")
    |> validate_length(:prize, max: 60, message: "Не длиннее 60 символов")
    |> validate_number(:teams_max,
      greater_than_or_equal_to: 2,
      less_than_or_equal_to: 64,
      message: "От 2 до 64"
    )
    |> validate_future()
  end

  defp validate_future(changeset) do
    case get_change(changeset, :starts_at) do
      %DateTime{} = at ->
        if DateTime.compare(at, DateTime.utc_now()) == :gt do
          changeset
        else
          add_error(changeset, :starts_at, "Время должно быть в будущем")
        end

      _ ->
        changeset
    end
  end
end

defmodule Core.Tournaments.Entry do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "tournament_entries" do
    field :tournament_id, :binary_id
    field :user_id, :binary_id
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

defmodule Core.Admin.Action do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "admin_actions" do
    field :actor_id, :binary_id
    field :target_id, :binary_id
    field :target_nickname, :string
    field :action, :string
    field :reason, :string
    field :until, :utc_datetime_usec
    timestamps(type: :utc_datetime_usec, updated_at: false)
  end
end
