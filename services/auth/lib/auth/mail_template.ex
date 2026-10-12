defmodule Auth.MailTemplate do
  @moduledoc """
  Фирменные письма AURA из `packages/email-templates` — источник правды там, правим только там.

  Шаблоны и эмблема читаются при компиляции (`@external_resource`): правка шаблона пересобирает модуль.
  Вёрстка таблицами, стили инлайн; эмблема — inline-вложение письма (`cid:aura-logo`), см. `Auth.Mail`.
  Подстановка — `{{имя}}`, значения для HTML экранируются.
  """

  @dir Path.expand("../../../../packages/email-templates", __DIR__)
  @names ~w(verify-email login-code notice)
  @ttl_minutes 10

  for name <- @names, ext <- ~w(html txt) do
    @external_resource Path.join([@dir, "templates", "#{name}.#{ext}"])
  end

  @external_resource Path.join([@dir, "assets", "aura-logo.png"])

  @templates Map.new(
               for name <- @names, ext <- ~w(html txt) do
                 {{name, ext}, File.read!(Path.join([@dir, "templates", "#{name}.#{ext}"]))}
               end
             )

  @logo File.read!(Path.join([@dir, "assets", "aura-logo.png"]))

  @doc "Эмблема для inline-вложения (Content-ID aura-logo)"
  def logo, do: @logo

  @doc "Письмо с кодом: `{тема, html, текст}`"
  def code(purpose, code, nickname) do
    {name, subject} =
      case purpose do
        :register -> {"verify-email", "Код подтверждения AURA: #{code}"}
        :login -> {"login-code", "Код для входа в AURA: #{code}"}
        :email_change -> {"verify-email", "Код подтверждения новой почты AURA: #{code}"}
      end

    digits =
      code
      |> to_string()
      |> String.graphemes()
      |> Enum.with_index(1)
      |> Map.new(fn {digit, i} -> {"code_#{i}", digit} end)

    vars =
      Map.merge(digits, %{
        "nickname" => nickname || "игрок",
        "code" => code,
        "expires_minutes" => @ttl_minutes,
        "support_url" => support_url()
      })

    {subject, render(name, "html", vars), render(name, "txt", vars)}
  end

  @doc "Служебное письмо: `{тема, html, текст}`"
  def notice(title, paragraphs) when is_list(paragraphs) do
    body_html =
      paragraphs
      |> Enum.map(&~s(<p style="margin:0 0 14px;">#{esc(&1)}</p>))
      |> Enum.join("\n")

    vars = %{
      "title" => title,
      "body_html" => {:raw, body_html},
      "body_text" => Enum.join(paragraphs, "\n\n"),
      "support_url" => support_url()
    }

    {title <> " — AURA", render("notice", "html", vars), render("notice", "txt", vars)}
  end

  defp render(name, ext, vars) do
    escape = if ext == "html", do: &esc/1, else: &to_string/1

    Regex.replace(~r/\{\{(\w+)\}\}/, Map.fetch!(@templates, {name, ext}), fn _, key ->
      case Map.get(vars, key, "") do
        {:raw, html} -> html
        value -> escape.(value)
      end
    end)
  end

  # Ссылка «Поддержка» в подвале: свой адрес из конфига или почта, с которой уходят письма
  defp support_url do
    smtp = Application.get_env(:auth, :smtp, [])
    Application.get_env(:auth, :support_url) || "mailto:#{smtp[:from] || smtp[:username]}"
  end

  defp esc(text) do
    text
    |> to_string()
    |> String.replace("&", "&amp;")
    |> String.replace("<", "&lt;")
    |> String.replace(">", "&gt;")
    |> String.replace("\"", "&quot;")
  end
end
