defmodule Core.DailyTasks do
  @moduledoc "Five rotating daily tasks. Only successful server actions advance them."
  @pool [
    {"conversation", "message", 3, 20, "Отправить 3 сообщения"},
    {"conversation_plus", "message", 10, 40, "Отправить 10 сообщений"},
    {"voice", "voice", 1, 20, "Подключиться к голосовому каналу"},
    {"profile", "profile", 1, 10, "Обновить оформление профиля"},
    {"tournament", "tournament", 1, 50, "Присоединиться к турниру"},
    {"friend", "friend", 1, 30, "Принять заявку в друзья"},
    {"visit", "visit", 3, 10, "Посмотреть профили 3 других игроков"},
    {"steam", "steam", 1, 20, "Обновить данные Steam"}
  ]
  def for_day(day) do
    @pool
    |> Enum.sort_by(fn {id, _, _, _, _} -> :crypto.hash(:sha256, "#{day}:#{id}") end)
    |> Enum.take(5)
    |> Enum.map(fn {id, action, target, reward, name} ->
      %{"id" => id, "action" => action, "target" => target, "reward" => reward, "name" => name}
    end)
  end
end
