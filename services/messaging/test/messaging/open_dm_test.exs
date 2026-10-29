defmodule Messaging.OpenDmTest do
  use Messaging.DataCase, async: true

  alias Messaging.Directory.GuildMember

  # #41: новая личка — только с другом или участником общего клана
  setup do
    %{a: Ecto.UUID.generate(), b: Ecto.UUID.generate()}
  end

  defp member(guild_id, user_id) do
    Repo.insert!(%GuildMember{guild_id: guild_id, user_id: user_id, role: "member"})
  end

  test "с незнакомым личку не открыть", %{a: a, b: b} do
    assert {:error, :not_related} = Messaging.Chat.open_dm(a, b)
  end

  test "с участником общего клана — можно, повторно — та же переписка", %{a: a, b: b} do
    guild = Ecto.UUID.generate()
    member(guild, a)
    member(guild, b)
    assert {:ok, %{id: id}} = Messaging.Chat.open_dm(a, b)
    assert {:ok, %{id: ^id}} = Messaging.Chat.open_dm(b, a)
  end

  test "участники разных кланов не знакомы", %{a: a, b: b} do
    member(Ecto.UUID.generate(), a)
    member(Ecto.UUID.generate(), b)
    assert {:error, :not_related} = Messaging.Chat.open_dm(a, b)
  end
end
