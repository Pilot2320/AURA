defmodule DesktopWeb.ErrorJSON do
  def render("404.json", _assigns) do
    %{error: %{code: "not_found", message: "Сборка не найдена"}}
  end

  def render(_template, _assigns) do
    %{error: %{code: "internal", message: "Сервис приложения недоступен"}}
  end
end
