defmodule Auth.PasswordReset do
  @moduledoc false
  import Ecto.Query
  require Logger
  alias Auth.Accounts.{EmailChallenge, User}
  alias Auth.{RateLimit, Repo, Security}

  @purpose "password_reset"
  @ttl_seconds 600
  @cooldown_seconds 60
  @max_attempts 5

  def request(email) do
    with {:ok, %{email: email}} <- Ecto.Changeset.apply_action(email_changeset(email), :validate),
         true <- RateLimit.allow?({:reset_email, String.downcase(email)}, 5, 600_000),
         {:ok, {challenge, delivery}} <- Repo.transaction(fn -> issue(email) end) do
      if delivery do
        deliver(fn ->
          {recipient, code} = delivery
          Auth.Mail.password_reset_code(recipient, code, @ttl_seconds)
        end)
      end

      {:ok,
       %{
         challengeId: challenge.id,
         expiresAt: challenge.expires_at,
         resendAfter: remaining(challenge)
       }}
    else
      false -> {:error, :rate_limited}
      error -> error
    end
  end

  def confirm(id, code, password) do
    with {:ok, %{new_password: password}} <-
           Ecto.Changeset.apply_action(password_changeset(password), :validate),
         {:ok, id} <- cast_challenge(id, code) do
      case Repo.transaction(fn -> confirm_locked(id, code, password) end) do
        {:ok, {:reset, user, sessions}} ->
          for sid <- sessions, do: Auth.Events.publish_session_revoked(user.id, sid)
          deliver(fn -> Auth.Notices.password_reset(user.email) end)
          :ok

        {:ok, error} ->
          error

        {:error, :unauthorized} ->
          {:error, :invalid_code}
      end
    end
  end

  defp issue(email) do
    # Serialize the cooldown for every address, including addresses without an account.
    Ecto.Adapters.SQL.query!(
      Repo,
      "SELECT pg_advisory_xact_lock(hashtextextended(lower($1::citext::text), 78))",
      [email],
      log: false
    )

    now = now()

    latest =
      Repo.one(
        from(c in EmailChallenge,
          where: c.purpose == @purpose and c.email == ^email,
          order_by: [desc: c.inserted_at],
          limit: 1
        ),
        log: false
      )

    if latest && remaining(latest) > 0 do
      {latest, nil}
    else
      user = eligible_user(email)
      id = Ecto.UUID.generate()
      code = random_code()

      from(c in EmailChallenge, where: c.purpose == @purpose and c.email == ^email)
      |> Repo.delete_all(log: false)

      challenge =
        Repo.insert!(
          %EmailChallenge{
            id: id,
            purpose: @purpose,
            email: email,
            user_id: user && user.id,
            security_version: user && user.security_version,
            code_hash: digest(id, code),
            expires_at: DateTime.add(now, @ttl_seconds),
            inserted_at: now
          },
          log: false
        )

      {challenge, if(user, do: {user.email, code})}
    end
  end

  defp eligible_user(email) do
    Repo.one(
      from(u in User,
        where:
          u.email == ^email and not is_nil(u.email_verified_at) and not is_nil(u.password_hash) and
            u.password_hash != "",
        lock: "FOR UPDATE"
      ),
      log: false
    )
  end

  defp confirm_locked(id, code, password) do
    hint = Repo.get_by(EmailChallenge, [id: id, purpose: @purpose], log: false)
    user = if hint && hint.user_id, do: Security.lock!(hint.user_id)

    challenge =
      Repo.one(
        from(c in EmailChallenge,
          where: c.id == ^id and c.purpose == @purpose,
          lock: "FOR UPDATE"
        ),
        log: false
      )

    cond do
      is_nil(challenge) or not is_nil(challenge.consumed_at) ->
        {:error, :invalid_code}

      DateTime.compare(challenge.expires_at, now()) != :gt ->
        {:error, :expired}

      challenge.attempts >= @max_attempts ->
        {:error, :reset_attempts_exhausted}

      not Plug.Crypto.secure_compare(challenge.code_hash, digest(id, code)) or is_nil(user) or
          user.security_version != challenge.security_version ->
        Repo.update!(Ecto.Changeset.change(challenge, attempts: challenge.attempts + 1),
          log: false
        )

        {:error, :invalid_code}

      true ->
        RateLimit.password_work(fn ->
          Repo.update!(Ecto.Changeset.change(user, password_hash: Argon2.hash_pwd_salt(password)),
            log: false
          )

          # The user lock serializes this with refresh, login and security changes.
          sessions = Auth.Sessions.revoke_all_locked!(user.id)
          {:reset, user, sessions}
        end)
    end
  end

  defp email_changeset(email) do
    {%{}, %{email: :string}}
    |> Ecto.Changeset.cast(%{email: email}, [:email])
    |> Ecto.Changeset.update_change(:email, &String.trim/1)
    |> Ecto.Changeset.validate_required([:email], message: "Обязательное поле")
    |> Ecto.Changeset.validate_length(:email, max: 254, count: :bytes)
    |> Ecto.Changeset.validate_format(:email, ~r/^[^@\s]+@[^@\s]+\.[^@\s]+$/u,
      message: "Проверьте адрес почты"
    )
  end

  defp password_changeset(password) do
    {%{}, %{new_password: :string}}
    |> Ecto.Changeset.cast(%{new_password: password}, [:new_password])
    |> Ecto.Changeset.validate_required([:new_password], message: "Обязательное поле")
    |> Ecto.Changeset.validate_length(:new_password, min: 8, message: "Не короче 8 символов")
    |> Ecto.Changeset.validate_length(:new_password, max: 1024, count: :bytes)
  end

  defp cast_challenge(id, code) when is_binary(id) and is_binary(code) and byte_size(code) == 6 do
    with {:ok, id} <- Ecto.UUID.cast(id), true <- Regex.match?(~r/\A[0-9]{6}\z/, code) do
      {:ok, id}
    else
      _ -> {:error, :invalid_code}
    end
  end

  defp cast_challenge(_, _), do: {:error, :invalid_code}

  defp remaining(challenge) do
    ms =
      DateTime.diff(DateTime.add(challenge.inserted_at, @cooldown_seconds), now(), :millisecond)

    max(0, div(ms + 999, 1000))
  end

  defp digest(id, code) do
    secret = AuthWeb.Endpoint.config(:secret_key_base)

    :crypto.mac(:hmac, :sha256, secret, "password-reset:" <> id <> ":" <> code)
    |> Base.encode16(case: :lower)
  end

  defp random_code do
    <<value::32>> = :crypto.strong_rand_bytes(4)

    if value < 4_294_000_000,
      do: value |> rem(1_000_000) |> Integer.to_string() |> String.pad_leading(6, "0"),
      else: random_code()
  end

  defp now, do: DateTime.utc_now() |> DateTime.truncate(:microsecond)

  defp deliver(fun) do
    case Task.Supervisor.start_child(Auth.ResetMail, fn -> send_mail(fun) end) do
      {:ok, _} ->
        :ok

      {:error, :max_children} ->
        Logger.warning("Очередь писем восстановления AURA заполнена")
    end
  end

  defp send_mail(fun) do
    fun.()
  rescue
    _ -> Logger.error("Не удалось отправить письмо восстановления AURA")
  end
end
