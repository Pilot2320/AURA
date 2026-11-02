defmodule AuraCommon.Error do
  @moduledoc "Единый JSON ошибок API."

  import Plug.Conn
  import Phoenix.Controller, only: [json: 2, status_message_from_template: 1]

  def render(template, _assigns) do
    %{error: %{code: "error", message: status_message_from_template(template)}}
  end

  def send(conn, status, code, message, fields \\ nil) do
    body = %{error: %{code: code, message: message}}
    body = if fields, do: put_in(body, [:error, :fields], fields), else: body
    conn |> put_status(status) |> json(body)
  end

  def fallback(conn, {:error, %Ecto.Changeset{} = changeset}) do
    if Enum.any?(changeset.errors, fn {_, {_, opts}} -> opts[:validation] == :service_unavailable end) do
      fallback(conn, {:error, :unavailable})
    else
      send(conn, 422, "validation_failed", "Проверьте поля", changeset_fields(changeset))
    end
  end

  def fallback(conn, {:error, :not_found}), do: send(conn, 404, "not_found", "Не найдено")

  def fallback(conn, {:error, :invite_not_found}),
    do: send(conn, 404, "invite_not_found", "Приглашение недействительно")

  def fallback(conn, {:error, :already_registered}),
    do: send(conn, 409, "already_registered", "Аккаунт уже создан. Войдите с почтой и паролем")

  def fallback(conn, {:error, :forbidden}), do: send(conn, 403, "forbidden", "Недостаточно прав")
  def fallback(conn, {:error, :conflict}), do: send(conn, 409, "conflict", "Уже существует")

  def fallback(conn, {:error, :email_taken}),
    do: send(conn, 409, "email_taken", "Эта почта уже занята")

  def fallback(conn, {:error, :captain_of_guild}),
    do: send(conn, 409, "captain_of_guild", "Сначала передайте капитанство")

  def fallback(conn, {:error, :captain_must_transfer}),
    do: send(conn, 409, "captain_must_transfer", "Сначала передайте капитанство")

  def fallback(conn, {:error, :last_channel}),
    do: send(conn, 409, "conflict", "Нельзя удалить последний текстовый канал")

  def fallback(conn, {:error, :full}), do: send(conn, 409, "full", "Мест больше нет")

  def fallback(conn, {:error, :already_exists}),
    do: send(conn, 409, "already_exists", "Этот игрок уже в списке")

  def fallback(conn, {:error, :invalid_credentials}),
    do: send(conn, 401, "invalid_credentials", "Неверная почта или пароль")

  def fallback(conn, {:error, :rate_limited}),
    do: send(conn, 429, "rate_limited", "Слишком часто, попробуйте чуть позже")

  def fallback(conn, {:error, :upload_quota}),
    do: send(conn, 429, "upload_unavailable", "Загрузка временно недоступна. Попробуйте позже")

  def fallback(conn, {:error, :upload_busy}),
    do: send(conn, 429, "upload_unavailable", "Загрузка временно недоступна. Попробуйте позже")

  def fallback(conn, {:error, :storage_full}),
    do: send(conn, 503, "upload_unavailable", "Загрузка временно недоступна. Попробуйте позже")

  def fallback(conn, {:error, :upload_size}),
    do: send(conn, 413, "payload_too_large", "Не удалось загрузить файл")

  def fallback(conn, {:error, reason})
      when reason in [
             :invalid_economy_request,
             :invalid_asset,
             :invalid_case_pool,
             :invalid_steam_id
           ],
      do: send(conn, 422, Atom.to_string(reason), "Проверьте параметры запроса")

  def fallback(conn, {:error, :idempotency_required}),
    do: send(conn, 422, "idempotency_required", "Передайте Idempotency-Key")

  def fallback(conn, {:error, :insufficient_aurons}),
    do: send(conn, 409, "insufficient_aurons", "Недостаточно Ауронов")

  def fallback(conn, {:error, :nickname_purchase_required}),
    do: send(conn, 409, "nickname_purchase_required", "Смена никнейма стоит 350 Ауронов")

  def fallback(conn, {:error, :already_owned}),
    do: send(conn, 409, "already_owned", "Этот предмет уже есть в инвентаре")

  def fallback(conn, {:error, :email_unverified}),
    do: send(conn, 403, "email_unverified", "Подтвердите почту")

  def fallback(conn, {:error, reason})
      when reason in [
             :idempotency_conflict,
             :catalog_changed,
             :task_incomplete,
             :task_day_expired,
             :winner_required,
             :winner_not_entered,
             :item_in_active_case,
             :active_tournament_prize,
             :account_closed
           ],
      do: send(conn, 409, Atom.to_string(reason), "Состояние изменилось. Обновите данные")

  def fallback(conn, {:error, reason}) when reason in [:steam_unavailable, :steam_not_configured],
    do: send(conn, 503, Atom.to_string(reason), "Данные Steam временно недоступны")

  def fallback(conn, {:error, :invalid_code}),
    do: send(conn, 422, "validation_failed", "Проверьте код", %{code: ["Неверный код"]})

  def fallback(conn, {:error, :expired}),
    do:
      send(conn, 422, "validation_failed", "Код устарел. Запросите новый", %{
        code: ["Код устарел. Запросите новый"]
      })

  def fallback(conn, {:error, :mail_failed}),
    do: send(conn, 503, "mail_failed", "Не удалось отправить письмо. Попробуйте ещё раз")

  def fallback(conn, {:error, :invalid_pet_project}),
    do: send(conn, 422, "invalid_pet_project", "Проверьте формат проекта, кадры и метаданные питомца")

  def fallback(conn, {:error, :unavailable}),
    do: send(conn, 503, "service_unavailable", "Сервис временно недоступен, попробуйте позже")

  def fallback(conn, {:error, :not_ready}),
    do: send(conn, 503, "service_unavailable", "Сервис временно недоступен, попробуйте позже")

  def fallback(_conn, other), do: raise("необработанная ошибка контроллера: #{inspect(other)}")

  def changeset_fields(changeset) do
    changeset
    |> Ecto.Changeset.traverse_errors(fn {msg, opts} ->
      Regex.replace(~r/%\{(\w+)\}/, msg, fn _, key ->
        opts |> Keyword.get(String.to_existing_atom(key), key) |> to_string()
      end)
    end)
    |> Map.new(fn {field, msgs} -> {AuraCommon.Params.camel_key(field), msgs} end)
  end
end
