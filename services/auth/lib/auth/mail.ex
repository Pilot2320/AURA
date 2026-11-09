defmodule Auth.Mail do
  @moduledoc """
  Исходящая почта сервиса. Коды регистрации и входа идут сюда же, куда потом
  пойдут служебные уведомления: `Auth.Notices`.
  """

  import Swoosh.Email
  require Logger

  def code(to, purpose, code, nickname \\ nil)
      when purpose in [:register, :login, :email_change] do
    {subject, html, text} = Auth.MailTemplate.code(purpose, code, nickname)
    deliver(to, subject, html, text)
  end

  def password_reset_code(to, code, ttl_seconds) do
    notice(to, "Восстановление пароля", [
      "Код восстановления пароля AURA: #{code}.",
      "Код действует #{div(ttl_seconds, 60)} минут. Если запрос не был отправлен владельцем, письмо можно проигнорировать."
    ])
  end

  def notice(to, title, paragraphs) when is_list(paragraphs) do
    {subject, html, text} = Auth.MailTemplate.notice(title, paragraphs)
    deliver(to, subject, html, text)
  end

  defp deliver(to, subject, html, text) do
    smtp = Application.get_env(:auth, :smtp, [])

    if blank?(smtp[:username]) or blank?(smtp[:password]) do
      Logger.error("SMTP не настроен. Письмо AURA не отправлено")
      {:error, :mail_failed}
    else
      email =
        new()
        |> to(to)
        |> from({smtp[:from_name] || "AURA", smtp[:from] || smtp[:username]})
        |> subject(subject)
        |> html_body(html)
        |> text_body(text)
        |> attachment(logo())

      case Auth.Mailer.deliver(email) do
        {:ok, _} ->
          :ok

        {:error, _reason} ->
          Logger.error("SMTP не принял письмо AURA")
          {:error, :mail_failed}
      end
    end
  end

  # Эмблема — вложение самого письма: её видно, даже когда почта блокирует внешние картинки
  defp logo do
    Swoosh.Attachment.new({:data, Auth.MailTemplate.logo()},
      filename: "aura-logo.png",
      content_type: "image/png",
      type: :inline,
      cid: "aura-logo"
    )
  end

  defp blank?(value), do: value in [nil, ""]
end
