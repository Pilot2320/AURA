# Письма AURA

Фирменные шаблоны писем для сервиса `auth`. Каждое письмо — пара: `*.html` (основное) и `*.txt` (текстовая версия,
её тоже нужно отправлять — так письма реже попадают в спам).

Вёрстка табличная, стили инлайн: только так письмо одинаково выглядит в Gmail, Outlook, Яндекс и Mail.ru.
Картинок нет (их блокируют по умолчанию) — логотип набран текстом. Посмотреть все письма с примерами данных:
`/kit` во фронтенде, раздел «Письма».

## Шаблоны

| Файл | Когда отправлять | Тема письма |
|---|---|---|
| `verify-email` | После регистрации — код подтверждения почты | `Код подтверждения AURA: {{code}}` |
| `login-code` | Вход с нового устройства — код второго шага | `Код для входа в AURA: {{code}}` |
| `new-login` | После успешного входа с нового устройства | `Новый вход в аккаунт AURA` |

## Переменные

Подстановка — простая замена `{{имя}}` на значение. Значения нужно экранировать для HTML (ник может содержать `<`).

| Переменная | Где | Пример |
|---|---|---|
| `{{nickname}}` | все | `maxwell` |
| `{{code}}` | `verify-email`, `login-code` (текст, прехедер) | `482913` |
| `{{code_1}}` … `{{code_6}}` | `verify-email`, `login-code` (ячейки в HTML) | `4`, `8`, `2`… |
| `{{expires_minutes}}` | `verify-email`, `login-code` | `10` |
| `{{device}}` | `login-code`, `new-login` | `Chrome на Windows` |
| `{{location}}` | `login-code`, `new-login` | `Москва, Россия` (по IP, приблизительно) |
| `{{time}}` | `login-code`, `new-login` | `6 октября, 14:32 (МСК)` |
| `{{secure_url}}` | `login-code`, `new-login` | ссылка «это был не я»: смена пароля и выход со всех устройств |
| `{{support_url}}` | все | `https://aura.gg/support` |

## Как подключить в Elixir (auth)

```elixir
defmodule Auth.Mailer.Templates do
  @dir Application.app_dir(:auth, "priv/email-templates")

  def render(name, vars) do
    html = File.read!(Path.join(@dir, "#{name}.html"))
    text = File.read!(Path.join(@dir, "#{name}.txt"))
    {fill(html, vars, &Phoenix.HTML.html_escape/1), fill(text, vars, & &1)}
  end

  defp fill(template, vars, escape) do
    Regex.replace(~r/\{\{(\w+)\}\}/, template, fn _, key ->
      vars |> Map.get(String.to_existing_atom(key), "") |> to_string() |> escape.() |> to_string()
    end)
  end
end
```

Ячейки кода: `code_1..code_6 = String.graphemes(code)`. Шаблоны копируются в `priv/email-templates` при сборке
(или монтируются в Docker) — источник правды остаётся здесь, меняем только в этом пакете.
