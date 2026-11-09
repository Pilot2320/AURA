defmodule Auth.Codes do
  @moduledoc "Одноразовые коды на почту: регистрация и вход."

  import Ecto.Query
  alias Auth.Accounts.{EmailChallenge, User}
  alias Auth.Repo

  @ttl_minutes 10
  @max_attempts 5

  def start_register(attrs) do
    changeset = User.registration_changeset(%User{}, attrs, hash_password: false)

    if changeset.valid? do
      email = Ecto.Changeset.get_change(changeset, :email)
      nickname = Ecto.Changeset.get_change(changeset, :nickname)

      cond do
        Repo.get_by(User, email: email) ->
          {:error, taken(:email, "Эта почта уже занята")}

        Repo.get_by(User, nickname: nickname) ->
          {:error, taken(:nickname, "Этот ник уже занят")}

        not Auth.RateLimit.allow?("mail:" <> String.downcase(email), 5, 600_000) ->
          {:error, :rate_limited}

        true ->
          Auth.RateLimit.password_work(fn ->
            hashed = User.hash_password(changeset)

            issue("register", email,
              nickname: nickname,
              password_hash: Ecto.Changeset.get_change(hashed, :password_hash),
              referral_code: Ecto.Changeset.get_change(changeset, :referral_code)
            )
          end)
      end
    else
      {:error, changeset}
    end
  end

  def start_email_change(user, email, password, sid \\ nil) do
    Auth.RateLimit.password_work(fn ->
      user_transaction(user, fn current ->
        if sid && not Auth.Sessions.active?(current.id, sid), do: Repo.rollback(:unauthorized)
        do_start_email_change(current, email, password)
      end)
    end)
  end

  defp do_start_email_change(%User{} = user, email, password) do
    changeset = email_changeset(email)

    cond do
      not changeset.valid? ->
        {:error, changeset}

      not is_binary(password) or byte_size(password) > 1024 ->
        {:error, :invalid_credentials}

      not Argon2.verify_pass(password, user.password_hash) ->
        {:error, :invalid_credentials}

      String.downcase(to_string(user.email)) ==
          String.downcase(Ecto.Changeset.get_change(changeset, :email)) ->
        {:error, same_email()}

      email_taken?(Ecto.Changeset.get_change(changeset, :email), user.id) ->
        {:error, :email_taken}

      not Auth.RateLimit.allow?(
        "mail:" <> String.downcase(Ecto.Changeset.get_change(changeset, :email)),
        5,
        600_000
      ) ->
        {:error, :rate_limited}

      true ->
        issue("email_change", Ecto.Changeset.get_change(changeset, :email),
          user_id: user.id,
          security_version: user.security_version,
          nickname: user.nickname
        )
    end
  end

  def start_login(%User{} = user) do
    user_transaction(user, &do_start_login/1)
  end

  defp do_start_login(user) do
    if Auth.RateLimit.allow?("mail:" <> String.downcase(user.email), 5, 600_000) do
      issue("login", user.email, user_id: user.id, security_version: user.security_version)
    else
      {:error, :rate_limited}
    end
  end

  def resend(id) do
    challenge_transaction(id, fn challenge ->
      case challenge do
        nil ->
          {:error, :not_found}

        %EmailChallenge{consumed_at: consumed, purpose: "register"} when not is_nil(consumed) ->
          {:error, :already_registered}

        %EmailChallenge{consumed_at: consumed} when not is_nil(consumed) ->
          {:error, :not_found}

        %EmailChallenge{} = challenge ->
          if Auth.RateLimit.allow?("mail:" <> String.downcase(challenge.email), 5, 600_000) do
            code = random_code()
            now = DateTime.utc_now() |> DateTime.truncate(:microsecond)

            challenge =
              challenge
              |> Ecto.Changeset.change(%{
                code_hash: hash(code),
                attempts: 0,
                expires_at: DateTime.add(now, @ttl_minutes, :minute)
              })
              |> Repo.update!()

            {:ok, challenge, code}
          else
            {:error, :rate_limited}
          end
      end
    end)
  end

  def verify(id, code) when is_binary(code) and byte_size(code) == 6 do
    challenge_transaction(id, fn challenge ->
      now = DateTime.utc_now() |> DateTime.truncate(:microsecond)

      cond do
        is_nil(challenge) ->
          {:error, :not_found}

        not is_nil(challenge.consumed_at) and challenge.purpose == "register" ->
          {:error, :already_registered}

        not is_nil(challenge.consumed_at) ->
          {:error, :not_found}

        DateTime.compare(challenge.expires_at, now) != :gt ->
          {:error, :expired}

        challenge.attempts >= @max_attempts ->
          {:error, :rate_limited}

        hash(to_string(code)) != challenge.code_hash ->
          challenge
          |> Ecto.Changeset.change(%{attempts: challenge.attempts + 1})
          |> Repo.update!()

          {:error, :invalid_code}

        challenge.purpose == "register" ->
          consume(challenge, now)
          create_user(challenge, now)

        challenge.purpose == "login" ->
          consume(challenge, now)
          {:ok, Repo.get!(User, challenge.user_id), :login}

        challenge.purpose == "email_change" ->
          consume(challenge, now)
          change_email(challenge)

        true ->
          {:error, :not_found}
      end
    end)
  end

  def verify(_, _), do: {:error, :invalid_code}

  defp issue(purpose, email, extra) do
    now = DateTime.utc_now() |> DateTime.truncate(:microsecond)

    from(c in EmailChallenge,
      where: c.email == ^email and c.purpose == ^purpose and is_nil(c.consumed_at)
    )
    |> Repo.update_all(set: [consumed_at: now])

    code = random_code()

    challenge =
      %EmailChallenge{}
      |> Ecto.Changeset.change(
        Map.merge(
          %{
            purpose: purpose,
            email: email,
            code_hash: hash(code),
            expires_at: DateTime.add(now, @ttl_minutes, :minute),
            attempts: 0
          },
          Map.new(extra)
        )
      )
      |> Repo.insert!()

    {:ok, challenge, code}
  end

  defp create_user(challenge, now) do
    result =
      %User{}
      |> Ecto.Changeset.change(%{
        email: challenge.email,
        referral_code: challenge.referral_code,
        nickname: challenge.nickname,
        password_hash: challenge.password_hash,
        email_verified_at: now,
        login_two_factor: false
      })
      |> Ecto.Changeset.unique_constraint(:email, message: "Эта почта уже занята")
      |> Ecto.Changeset.unique_constraint(:nickname, message: "Этот ник уже занят")
      |> Repo.insert()

    case result do
      {:ok, user} -> {:ok, user, :registered}
      {:error, changeset} -> Repo.rollback(changeset)
    end
  end

  defp change_email(challenge) do
    user = Auth.Security.lock!(challenge.user_id)

    user
    |> Ecto.Changeset.change(%{
      email: challenge.email,
      email_verified_at: DateTime.utc_now() |> DateTime.truncate(:microsecond)
    })
    |> Ecto.Changeset.unique_constraint(:email, message: "Эта почта уже занята")
    |> Repo.update()
    |> case do
      {:ok, user} ->
        Auth.Security.invalidate!(user.id)
        {:ok, Repo.get!(User, user.id), :email_changed}

      {:error, changeset} ->
        Repo.rollback(changeset)
    end
  end

  defp user_transaction(user, fun) do
    Repo.transaction(fn ->
      current = Auth.Security.lock!(user.id)

      if current.security_version != user.security_version or Auth.Accounts.banned?(current),
        do: Repo.rollback(:unauthorized)

      fun.(current)
    end)
    |> unwrap()
  end

  defp challenge_transaction(id, fun) do
    if is_binary(id) and match?({:ok, _}, Ecto.UUID.cast(id)) do
      Repo.transaction(fn ->
        hint = Repo.get(EmailChallenge, id)

        if is_nil(hint) or hint.purpose not in ["register", "login", "email_change"],
          do: Repo.rollback(:not_found)

        user = if hint && hint.user_id, do: Auth.Security.lock!(hint.user_id)
        challenge = Repo.one(from c in EmailChallenge, where: c.id == ^id, lock: "FOR UPDATE")

        if user && (is_nil(challenge) or not Auth.Security.current?(challenge, user)),
          do: Repo.rollback(:not_found)

        fun.(challenge)
      end)
      |> unwrap()
    else
      {:error, :not_found}
    end
  end

  defp unwrap({:ok, value}), do: value
  defp unwrap({:error, reason}), do: {:error, reason}

  defp email_changeset(email) do
    {%{}, %{email: :string}}
    |> Ecto.Changeset.cast(%{"email" => email}, [:email])
    |> Ecto.Changeset.validate_required([:email], message: "Обязательное поле")
    |> Ecto.Changeset.validate_length(:email, max: 254, count: :bytes)
    |> Ecto.Changeset.update_change(:email, &String.trim/1)
    |> Ecto.Changeset.validate_format(:email, ~r/^[^\s]+@[^\s]+\.[^\s]+$/u,
      message: "Похоже, это не почта"
    )
  end

  defp email_taken?(email, user_id) do
    case Repo.get_by(User, email: email) do
      nil -> false
      %{id: ^user_id} -> false
      _ -> true
    end
  end

  defp same_email do
    %User{}
    |> Ecto.Changeset.change()
    |> Ecto.Changeset.add_error(:email, "Это уже ваша почта")
  end

  defp consume(challenge, now) do
    challenge |> Ecto.Changeset.change(%{consumed_at: now}) |> Repo.update!()
  end

  defp taken(field, message) do
    %User{}
    |> Ecto.Changeset.change()
    |> Ecto.Changeset.add_error(field, message)
  end

  defp random_code do
    (:rand.uniform(1_000_000) - 1) |> Integer.to_string() |> String.pad_leading(6, "0")
  end

  defp hash(raw), do: :crypto.hash(:sha256, raw) |> Base.encode16(case: :lower)
end
