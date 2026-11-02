defmodule Core.Accounts do
  import Ecto.Query
  alias Core.Accounts.{DeletedUser, Profile}
  alias Core.Repo

  def upsert_registered(%{"userId" => id, "email" => email, "nickname" => nickname}) do
    if deleted?(id) do
      :ok
    else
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
  end

  def upsert_registered(_), do: :skip

  def apply_updated(%{"userId" => id} = data) do
    if deleted?(id) do
      :ok
    else
      case Repo.get(Profile, id) do
        nil ->
          :ok

        profile ->
          changes =
            %{}
            |> put_if(:nickname, data["nickname"])
            |> put_if(:email, data["email"])

          if changes == %{} do
            :ok
          else
            case profile |> Ecto.Changeset.change(changes) |> Repo.update() do
              {:ok, _} -> :ok
              {:error, reason} -> {:error, reason}
            end
          end
      end
    end
  end

  def apply_updated(_), do: :skip

  def ensure_from_claims(%{user_id: id, nickname: nickname}) do
    cond do
      deleted?(id) ->
        nil

      profile = Repo.get(Profile, id) ->
        profile

      true ->
        %Profile{}
        |> Ecto.Changeset.change(%{id: id, email: id <> "@users.aura", nickname: nickname})
        |> Repo.insert!()
    end
  end

  def update_me(id, attrs, mode \\ :normal) do
    if deleted?(id) do
      {:error, :not_found}
    else
      profile = Repo.get!(Profile, id)

      changing_nickname =
        Map.has_key?(attrs, "nickname") and
          (not is_binary(attrs["nickname"]) or String.trim(attrs["nickname"]) != profile.nickname)

      if mode != :paid and changing_nickname do
        {:error, :nickname_purchase_required}
      else
        profile
        |> Ecto.Changeset.change()
        |> put_nickname(attrs)
        |> put_color(attrs)
        |> put_bio(attrs)
        |> Core.ProfileLook.put(attrs)
        |> put_file(attrs, "avatar_file_id", :avatar_file_id)
        |> put_file(attrs, "banner_file_id", :banner_file_id)
        |> Repo.update()
        |> case do
          {:ok, saved} = ok ->
            Core.Events.publish("user.updated", %{userId: saved.id, nickname: saved.nickname})

            ok

          error ->
            error
        end
      end
    end
  end

  def delete_me(id, password) when is_binary(password) do
    with :ok <- Core.AuthClient.verify_password(id, password),
         :ok <- ensure_not_captain(id) do
      delete_account(id)
    end
  end

  def delete_me(_id, _), do: {:error, password_required()}

  @doc "Удаление аккаунта: в auth, затем профиль и связи здесь. Капитанство решает вызывающий (delete_me, Core.Admin)"
  def delete_account(id) do
    with {:ok, _} <- Core.Economy.close_account(id) do
      case Core.AuthClient.delete_account(id) do
        :ok ->
          {:ok, _} = Core.EconomyDB.transaction(fn -> purge(id) end)
          Core.Events.publish("user.deleted", %{userId: id})
          :ok

        error ->
          Core.Economy.reopen_account(id)
          error
      end
    end
  end

  def list_users do
    Profile |> order_by([p], asc: p.nickname) |> Repo.all()
  end

  @doc """
  Игроки, которых этот игрок знает (#41): он сам, друзья и заявки, участники его кланов, собеседники по личкам.
  Раньше GET /users отдавал всех игроков платформы любому вошедшему
  """
  def related_users(user_id) do
    relations =
      from(r in Core.Relationships.Relationship,
        where: r.requester_id == ^user_id or r.addressee_id == ^user_id,
        select: [r.requester_id, r.addressee_id]
      )
      |> Repo.all()
      |> List.flatten()

    my_guilds =
      from(m in Core.Guilds.Membership, where: m.user_id == ^user_id, select: m.guild_id)

    clanmates =
      from(m in Core.Guilds.Membership,
        where: m.guild_id in subquery(my_guilds),
        select: m.user_id
      )
      |> Repo.all()

    ids =
      Enum.uniq([user_id | relations ++ clanmates ++ Core.PresenceClient.dm_peer_ids(user_id)])

    Profile |> where([p], p.id in ^ids) |> order_by([p], asc: p.nickname) |> Repo.all()
  end

  @doc "Один игрок по id (кроме удалённых) — id случайные, перебором их не найти"
  def get_user(id) do
    with true <- uuid?(id),
         false <- deleted?(id),
         %Profile{} = profile <- Repo.get(Profile, id) do
      {:ok, profile}
    else
      _ -> {:error, :not_found}
    end
  end

  @doc "Игрок по точному нику (без учёта регистра) — для заявки в друзья, если знаешь ник"
  def find_by_nickname(nickname) when is_binary(nickname) do
    case get_by_nickname(String.trim(nickname)) do
      %Profile{id: id} = profile ->
        if deleted?(id), do: {:error, :not_found}, else: {:ok, profile}

      nil ->
        {:error, :not_found}
    end
  end

  defp uuid?(id), do: is_binary(id) and match?({:ok, _}, Ecto.UUID.cast(id))

  def get_by_nickname(nickname) do
    Profile
    |> where([p], fragment("lower(?) = lower(?)", p.nickname, ^nickname))
    |> Repo.one()
  end

  defp deleted?(id), do: Repo.get(DeletedUser, id) != nil

  defp ensure_not_captain(user_id) do
    captain =
      Repo.exists?(
        from m in Core.Guilds.Membership,
          where: m.user_id == ^user_id and m.role == "captain"
      )

    if captain, do: {:error, :captain_of_guild}, else: :ok
  end

  defp purge(id) do
    now = DateTime.utc_now() |> DateTime.truncate(:microsecond)

    Repo.insert_all("deleted_users", [%{id: Ecto.UUID.dump!(id), inserted_at: now}],
      on_conflict: :nothing,
      conflict_target: :id
    )

    from(e in Core.Tournaments.Entry, where: e.user_id == ^id) |> Repo.delete_all()

    from(r in Core.Relationships.Relationship,
      where: r.requester_id == ^id or r.addressee_id == ^id
    )
    |> Repo.delete_all()

    from(m in Core.Guilds.Membership, where: m.user_id == ^id) |> Repo.delete_all()

    if profile = Repo.get(Profile, id), do: Repo.delete!(profile)

    for table <- ["shop_equipment", "shop_inventory", "shop_preferences", "steam_links"] do
      Core.EconomyDB.query("DELETE FROM #{table} WHERE user_id=$1", [Ecto.UUID.dump!(id)])
    end

    :ok
  end

  defp put_nickname(changeset, attrs) do
    if Map.has_key?(attrs, "nickname") do
      changeset
      |> Ecto.Changeset.cast(attrs, [:nickname])
      |> Ecto.Changeset.validate_required([:nickname], message: "Обязательное поле")
      |> Ecto.Changeset.update_change(:nickname, &String.trim/1)
      |> Ecto.Changeset.validate_length(:nickname,
        min: 3,
        max: 32,
        message: "От 3 до 32 символов"
      )
      |> Ecto.Changeset.unique_constraint(:nickname, message: "Этот ник уже занят")
    else
      changeset
    end
  end

  defp put_color(changeset, attrs) do
    if Map.has_key?(attrs, "color") do
      case attrs["color"] do
        color when is_binary(color) ->
          trimmed = String.trim(color)

          cond do
            trimmed == "" ->
              Ecto.Changeset.put_change(changeset, :color, nil)

            AuraCommon.Identity.valid_color?(trimmed) ->
              Ecto.Changeset.put_change(
                changeset,
                :color,
                AuraCommon.Identity.canonical_color(trimmed)
              )

            true ->
              Ecto.Changeset.add_error(changeset, :color, "Выберите цвет из палитры")
          end

        nil ->
          Ecto.Changeset.put_change(changeset, :color, nil)

        _ ->
          Ecto.Changeset.add_error(changeset, :color, "Выберите цвет из палитры")
      end
    else
      changeset
    end
  end

  defp put_bio(changeset, attrs) do
    if Map.has_key?(attrs, "bio") do
      bio =
        case attrs["bio"] do
          value when is_binary(value) -> String.trim(value)
          _ -> nil
        end

      bio = if bio in [nil, ""], do: nil, else: bio

      changeset
      |> Ecto.Changeset.put_change(:bio, bio)
      |> Ecto.Changeset.validate_length(:bio, max: 190, message: "Не длиннее 190 символов")
    else
      changeset
    end
  end

  defp put_file(changeset, attrs, key, field) do
    camel = AuraCommon.Params.camel_key(key)

    cond do
      Map.has_key?(attrs, key) ->
        apply_file_change(changeset, attrs[key], field)

      Map.has_key?(attrs, camel) ->
        apply_file_change(changeset, attrs[camel], field)

      true ->
        changeset
    end
  end

  defp apply_file_change(changeset, val, field) when val in [nil, ""] do
    Ecto.Changeset.put_change(changeset, field, nil)
  end

  defp apply_file_change(changeset, val, field) do
    case Core.MediaFiles.check(changeset.data.id, val) do
      {:ok, file_id} ->
        Ecto.Changeset.put_change(changeset, field, file_id)

      {:error, :forbidden_file} ->
        Ecto.Changeset.add_error(changeset, field, "Это не ваш файл")

      {:error, :not_image} ->
        Ecto.Changeset.add_error(changeset, field, "Нужна картинка")

      {:error, :too_big} ->
        Ecto.Changeset.add_error(changeset, field, "Картинка больше 8 МБ")

      {:error, :missing} ->
        Ecto.Changeset.add_error(changeset, field, "Файл не найден")

      {:error, :unavailable} ->
        Ecto.Changeset.add_error(changeset, field, "Сервис медиа временно недоступен",
          validation: :service_unavailable
        )

      {:error, _} ->
        Ecto.Changeset.add_error(changeset, field, "Некорректный файл")
    end
  end

  defp put_if(map, _key, nil), do: map
  defp put_if(map, _key, ""), do: map
  defp put_if(map, key, value), do: Map.put(map, key, value)

  defp password_required do
    %Profile{}
    |> Ecto.Changeset.change()
    |> Ecto.Changeset.add_error(:password, "Обязательное поле")
  end
end
