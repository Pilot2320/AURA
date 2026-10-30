defmodule Messaging.Directory.User do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: false}
  schema "users" do
    field :nickname, :string
    timestamps(type: :utc_datetime_usec)
  end
end

defmodule Messaging.Directory.GuildMember do
  use Ecto.Schema

  @primary_key false
  schema "guild_members" do
    field :guild_id, :binary_id, primary_key: true
    field :user_id, :binary_id, primary_key: true
    field :role, :string
    timestamps(type: :utc_datetime_usec, updated_at: false)
  end
end

defmodule Messaging.Directory.Channel do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "channels" do
    field :stream_host_id, :binary_id
    field :guild_id, :binary_id
    field :kind, :string
    timestamps(type: :utc_datetime_usec)
  end
end

defmodule Messaging.Chat.DirectChannel do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "direct_channels" do
    field :channel_id, :binary_id
    field :user_a, :binary_id
    field :user_b, :binary_id
    field :last_message, :string
    field :last_message_at, :utc_datetime_usec
    timestamps(type: :utc_datetime_usec)
  end
end

defmodule Messaging.Chat.Message do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "messages" do
    field :channel_id, :binary_id
    field :author_id, :binary_id
    field :text, :string, default: ""
    field :attachments, {:array, :map}, default: []
    field :reply_to_id, :binary_id
    field :reply, :map, virtual: true
    field :edited_at, :utc_datetime_usec
    field :deleted_at, :utc_datetime_usec
    timestamps(type: :utc_datetime_usec)
  end
end

defmodule Messaging.Chat.Reaction do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "reactions" do
    field :message_id, :binary_id
    field :user_id, :binary_id
    field :key, :string
    timestamps(type: :utc_datetime_usec, updated_at: false)
  end
end

defmodule Messaging.Chat.ReadState do
  use Ecto.Schema

  @primary_key false
  schema "read_states" do
    field :user_id, :binary_id, primary_key: true
    field :channel_id, :binary_id, primary_key: true
    field :last_read_message_id, :binary_id
    field :last_read_at, :utc_datetime_usec
  end
end

defmodule Messaging.Chat.Read do
  use Ecto.Schema

  @primary_key false
  schema "reads" do
    field :channel_id, :binary_id, primary_key: true
    field :user_id, :binary_id, primary_key: true
    field :last_read_at, :utc_datetime_usec
  end
end

defmodule Messaging.Files.File do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: false}
  schema "files" do
    field :owner_id, :binary_id
    field :kind, :string
    field :name, :string
    field :url, :string
    field :content_type, :string
    field :size_bytes, :integer
    timestamps(type: :utc_datetime_usec, updated_at: false)
  end
end
