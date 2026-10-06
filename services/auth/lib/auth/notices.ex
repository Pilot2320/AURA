defmodule Auth.Notices do
  @moduledoc """
  Служебные письма клиентам через тот же SMTP, что и коды.

  Новый тип уведомления — функция здесь, без отдельного почтового ящика.
  Рассылку по списку подключать к `deliver/3`, когда появится сценарий.
  """

  def login_codes_enabled(email) do
    deliver(email, "Код при входе включён", [
      "Теперь при входе в AURA на эту почту приходит код.",
      "Если переключатель включали не вы, зайдите в аккаунт и выключите его в меню профиля."
    ])
  end

  def deliver(email, title, paragraphs) when is_list(paragraphs) do
    case Auth.Mail.notice(email, title, paragraphs) do
      :ok ->
        :ok

      {:error, reason} ->
        require Logger
        Logger.warning("Служебное письмо «#{title}» не ушло на #{email}: #{inspect(reason)}")
        :ok
    end
  end
end
