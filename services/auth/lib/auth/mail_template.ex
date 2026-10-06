defmodule Auth.MailTemplate do
  @moduledoc """
  Письмо в тёмном стекле AURA. Вёрстка таблицами: почтовые клиенты не понимают flex и стекло.
  """

  def code(purpose, code) do
    {title, lead} =
      case purpose do
        :register ->
          {"Подтвердите почту",
           "Чтобы открыть аккаунт, введите этот код в AURA. Он действует 10 минут."}

        :login ->
          {"Вход в AURA",
           "Кто-то входит в ваш аккаунт. Если это вы, введите код. Он действует 10 минут."}
      end

    {title, render(title, lead, code_block(code), "Если это были не вы, ничего делать не нужно.")}
  end

  def notice(title, paragraphs) when is_list(paragraphs) do
    body =
      paragraphs
      |> Enum.map(fn text ->
        ~s(<p style="margin:0 0 14px;font-size:15px;line-height:1.5;color:#b3afc8;">#{esc(text)}</p>)
      end)
      |> Enum.join()

    render(title, nil, body, "Служебное письмо AURA.")
  end

  defp code_block(code) do
    style =
      "margin:0;padding:18px 12px;background:#07060e;border:1px solid rgba(255,255,255,0.12);" <>
        "border-radius:14px;font-size:32px;letter-spacing:0.35em;text-align:center;color:#f4f3fa;font-weight:600;"

    ~s(<p style="#{style}">#{esc(code)}</p>)
  end

  defp render(title, lead, inner, footer) do
    lead_html =
      if lead do
        ~s(<p style="margin:0 0 22px;font-size:15px;line-height:1.5;color:#b3afc8;">#{esc(lead)}</p>)
      else
        ""
      end

    """
    <!DOCTYPE html>
    <html lang="ru">
    <body style="margin:0;padding:0;background:#07060e;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#07060e;padding:32px 12px;">
        <tr>
          <td align="center">
            <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;background:#120e22;border:1px solid rgba(255,255,255,0.11);border-radius:28px;overflow:hidden;">
              <tr>
                <td style="height:4px;background:#8b5cff;font-size:0;line-height:0;">&nbsp;</td>
              </tr>
              <tr>
                <td style="padding:28px 28px 8px;font-family:Inter,Segoe UI,Roboto,sans-serif;">
                  <p style="margin:0 0 18px;font-size:12px;letter-spacing:0.22em;color:#c9bcff;">AURA</p>
                  <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;font-weight:600;color:#f4f3fa;">#{esc(title)}</h1>
                  #{lead_html}
                  #{inner}
                  <p style="margin:22px 0 0;font-size:12px;line-height:1.45;color:#8c88a4;">#{esc(footer)}</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
    """
  end

  defp esc(text) do
    text
    |> to_string()
    |> String.replace("&", "&amp;")
    |> String.replace("<", "&lt;")
    |> String.replace(">", "&gt;")
  end
end
