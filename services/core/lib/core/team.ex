defmodule Core.Team do
  @moduledoc """
  Команда разработчиков AURA: кто из игроков разработчик и с какими ролями.

  Раньше фронт хранил список **ников** у себя в коде: его видел любой посетитель, а занявший освободившийся
  ник получал значок DEV и раздел «Модерация». Теперь список — только на сервере и по **id аккаунта**:
  переменная окружения `AURA_TEAM` (JSON `{"<user id>": ["frontend", "ui"]}`), читается при запуске core.
  Без неё команда пуста. Роли — только из белого списка; права модерации (#41) проверять через `member?/1`.
  """

  require Logger

  @roles ~w(lead frontend ui qa backend architect devops design)

  @doc "Роли игрока в команде; [] — не из команды"
  def roles(user_id) when is_binary(user_id) do
    team()
    |> Map.get(String.downcase(user_id), [])
    |> Enum.filter(&(&1 in @roles))
  end

  def roles(_), do: []

  @doc "Игрок из команды разработчиков"
  def member?(user_id), do: roles(user_id) != []

  # AURA_TEAM разбирается один раз и кэшируется (persistent_term): роли нужны при каждой выдаче игрока
  defp team do
    json = Application.get_env(:core, :team_json)

    case :persistent_term.get({__MODULE__, json}, :none) do
      :none ->
        parsed = parse(json)
        :persistent_term.put({__MODULE__, json}, parsed)
        parsed

      parsed ->
        parsed
    end
  end

  @doc "Разбор AURA_TEAM: ключи — id в нижнем регистре, значения — только строки; ошибка в JSON — пустая команда"
  def parse(nil), do: %{}
  def parse(""), do: %{}

  def parse(json) when is_binary(json) do
    case Jason.decode(json) do
      {:ok, map} when is_map(map) ->
        for {id, roles} <- map, is_binary(id), is_list(roles), into: %{} do
          {String.downcase(id), Enum.filter(roles, &is_binary/1)}
        end

      _ ->
        Logger.error(
          "AURA_TEAM: ожидается JSON вида {\"<user id>\": [\"frontend\"]} — команда пуста"
        )

        %{}
    end
  end
end
