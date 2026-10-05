defmodule MessagingWeb.MessageControllerTest do
  use MessagingWeb.ConnCase, async: true

  alias Messaging.Directory.{Channel, GuildMember}
  alias Messaging.Repo

  test "без токена нельзя читать чат", %{conn: conn} do
    id = Ecto.UUID.generate()

    assert %{"error" => %{"code" => "unauthorized"}} =
             json_response(get(conn, "/channels/#{id}/messages"), 401)
  end

  test "сообщение в канале сервера", %{conn: conn} do
    user_id = Ecto.UUID.generate()
    guild_id = Ecto.UUID.generate()

    channel =
      %Channel{}
      |> Ecto.Changeset.change(%{guild_id: guild_id, kind: "text"})
      |> Repo.insert!()

    %GuildMember{}
    |> Ecto.Changeset.change(%{guild_id: guild_id, user_id: user_id, role: "member"})
    |> Repo.insert!()

    conn = authed(conn, user_id, "lizzy")

    conn = post(conn, "/channels/#{channel.id}/messages", %{"text" => "Кто на ранкед?"})

    assert %{"text" => "Кто на ранкед?", "authorId" => ^user_id, "reactions" => []} =
             json_response(conn, 201)

    assert [%{"text" => "Кто на ранкед?"}] =
             json_response(get(conn, "/channels/#{channel.id}/messages"), 200)

    stranger = authed(build_conn(), Ecto.UUID.generate())

    assert %{"error" => %{"code" => "forbidden"}} =
             json_response(
               post(stranger, "/channels/#{channel.id}/messages", %{"text" => "нет"}),
               403
             )
  end
end
