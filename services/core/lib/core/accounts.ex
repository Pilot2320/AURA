defmodule Core.Accounts do
  import Ecto.Query
  alias Core.Accounts.Profile
  alias Core.Repo

  def upsert_registered(%{"userId" => id, "email" => email, "nickname" => nickname}) do
    now = DateTime.utc_now() |> DateTime.truncate(:microsecond)

    Repo.insert_all(
      "profiles",
      [
        %{
          id: Ecto.UUID.dump!(id),
          email: email,
          nickname: nickname,
          inserted_at: now,
          updated_at: now
        }
      ],
      on_conflict: {:replace, [:email, :nickname, :updated_at]},
      conflict_target: :id
    )

    :ok
  end

  def upsert_registered(_), do: :skip

  def ensure_from_claims(%{user_id: id, nickname: nickname}) do
    case Repo.get(Profile, id) do
      %Profile{} = profile ->
        profile

      nil ->
        %Profile{}
        |> Ecto.Changeset.change(%{id: id, email: id <> "@users.aura", nickname: nickname})
        |> Repo.insert!()
    end
  end

  def update_me(id, attrs) do
    profile = Repo.get!(Profile, id)

    profile
    |> Ecto.Changeset.cast(attrs, [:nickname])
    |> Ecto.Changeset.validate_required([:nickname], message: "Обязательное поле")
    |> Ecto.Changeset.update_change(:nickname, &String.trim/1)
    |> Ecto.Changeset.validate_length(:nickname, min: 3, max: 32, message: "От 3 до 32 символов")
    |> Ecto.Changeset.unique_constraint(:nickname, message: "Этот ник уже занят")
    |> Repo.update()
  end

  def list_users do
    Profile |> order_by([p], asc: p.nickname) |> Repo.all()
  end

  def get_by_nickname(nickname) do
    Profile
    |> where([p], fragment("lower(?) = lower(?)", p.nickname, ^nickname))
    |> Repo.one()
  end
end
