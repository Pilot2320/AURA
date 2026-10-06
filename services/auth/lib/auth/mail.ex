defmodule Auth.Mail do
  @moduledoc """
  Исходящая почта сервиса. Коды регистрации и входа идут сюда же, куда потом
  пойдут служебные уведомления: `Auth.Notices`.
  """

  import Swoosh.Email
  require Logger

  def code(to, purpose, code) when purpose in [:register, :login] do
    {title, html} = Auth.MailTemplate.code(purpose, code)

    subject =
      case purpose do
        :register -> "Код подтверждения AURA"
        :login -> "Код входа в AURA"
      end

    text =
      "#{title}\n\n#{code}\n\nКод действует 10 минут. Если это были не вы, ничего делать не нужно."

    deliver(to, subject, html, text)
  end

  def notice(to, title, paragraphs) when is_list(paragraphs) do
    html = Auth.MailTemplate.notice(title, paragraphs)
    text = Enum.join([title | paragraphs], "\n\n")
    deliver(to, title <> " — AURA", html, text)
  end

  defp deliver(to, subject, html, text) do
    smtp = Application.get_env(:auth, :smtp, [])

    if blank?(smtp[:username]) or blank?(smtp[:password]) do
      Logger.error("SMTP не настроен — письмо «#{subject}» на #{to} не отправлено")
      {:error, :mail_failed}
    else
      email =
        new()
        |> to(to)
        |> from({smtp[:from_name] || "AURA", smtp[:from] || smtp[:username]})
        |> subject(subject)
        |> html_body(html)
        |> text_body(text)

      case Auth.Mailer.deliver(email) do
        {:ok, _} ->
          :ok

        {:error, reason} ->
          Logger.error("SMTP не принял письмо «#{subject}» на #{to}: #{inspect(reason)}")
          {:error, :mail_failed}
      end
    end
  end

  defp blank?(value), do: value in [nil, ""]
end
