defmodule Core.TeamTest do
  use ExUnit.Case, async: false

  @id "AAAAAAAA-1111-4222-8333-444444444444"

  setup do
    before = Application.get_env(:core, :team_json)
    on_exit(fn -> Application.put_env(:core, :team_json, before) end)
  end

  test "роли по id аккаунта, регистр id не важен, чужие роли отбрасываются" do
    Application.put_env(:core, :team_json, ~s({"#{@id}": ["frontend", "ui", "god"]}))
    assert Core.Team.roles(String.downcase(@id)) == ["frontend", "ui"]
    assert Core.Team.member?(@id)
  end

  test "без переменной или с ошибкой в JSON — команда пуста" do
    Application.put_env(:core, :team_json, nil)
    refute Core.Team.member?(@id)
    Application.put_env(:core, :team_json, "{not json")
    assert Core.Team.roles(@id) == []
  end

  test "не строки в ролях и не списки отбрасываются" do
    assert Core.Team.parse(~s({"#{@id}": ["qa", 1, null], "x": "lead"})) == %{
             String.downcase(@id) => ["qa"]
           }
  end
end
