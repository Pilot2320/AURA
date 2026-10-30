defmodule Messaging.Places.Place do
  use Ecto.Schema
  import Ecto.Changeset

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "places" do
    field :chat_id, :binary_id
    field :created_by, :binary_id
    field :title, :string
    field :address, :string
    field :category, :string
    field :link, :string
    field :note, :string
    field :photos, {:array, :map}, default: []
    field :status, :string
    field :rating, :integer
    field :planned_at, :utc_datetime_usec
    timestamps(type: :utc_datetime_usec)
  end

  def changeset(place, attrs) do
    place
    |> cast(attrs, [:title, :address, :category, :link, :note, :status, :rating, :planned_at])
    |> update_change(:title, fn value ->
      if is_binary(value), do: String.trim(value), else: value
    end)
    |> validate_required([:title, :category, :status])
    |> validate_length(:title, min: 1, max: 80)
    |> validate_length(:address, max: 120)
    |> validate_length(:note, max: 300)
    |> validate_length(:link, max: 2048)
    |> validate_inclusion(:category, ~w(food coffee bar fun nature culture other))
    |> validate_inclusion(:status, ~w(want planned visited))
    |> validate_number(:rating, greater_than_or_equal_to: 1, less_than_or_equal_to: 5)
    |> validate_change(:link, fn :link, url ->
      uri = URI.parse(url)

      if uri.scheme in ["http", "https"] and is_binary(uri.host) and uri.host != "" and
           is_nil(uri.userinfo) and not Regex.match?(~r/[\s"'<>\\]/, url),
         do: [],
         else: [link: "Нужна ссылка http(s)"]
    end)
  end
end
