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

  test "ответ сохраняется и помечает удалённый оригинал", %{conn: conn} do
    user_id = Ecto.UUID.generate()
    guild_id = Ecto.UUID.generate()

    channel =
      %Channel{}
      |> Ecto.Changeset.change(%{guild_id: guild_id, kind: "text"})
      |> Repo.insert!()

    other =
      %Channel{}
      |> Ecto.Changeset.change(%{guild_id: guild_id, kind: "text"})
      |> Repo.insert!()

    %GuildMember{}
    |> Ecto.Changeset.change(%{guild_id: guild_id, user_id: user_id, role: "member"})
    |> Repo.insert!()

    conn = authed(conn, user_id, "lizzy")

    original =
      json_response(
        post(conn, "/channels/#{channel.id}/messages", %{"text" => "го на ранкед"}),
        201
      )

    foreign =
      json_response(
        post(conn, "/channels/#{other.id}/messages", %{"text" => "другой канал"}),
        201
      )

    assert %{"error" => %{"code" => "validation_failed", "fields" => %{"replyToId" => [_]}}} =
             json_response(
               post(conn, "/channels/#{channel.id}/messages", %{
                 "text" => "нет",
                 "replyToId" => foreign["id"]
               }),
               422
             )

    reply =
      json_response(
        post(conn, "/channels/#{channel.id}/messages", %{
          "text" => "я за",
          "replyToId" => original["id"]
        }),
        201
      )

    assert reply["replyTo"]["id"] == original["id"]
    assert reply["replyTo"]["authorId"] == user_id
    assert reply["replyTo"]["text"] == "го на ранкед"

    assert response(delete(conn, "/messages/#{original["id"]}"), 204) == ""

    loaded = json_response(get(conn, "/channels/#{channel.id}/messages"), 200)
    reply_row = Enum.find(loaded, &(&1["id"] == reply["id"]))
    assert reply_row["replyTo"]["deleted"] == true
  end

  test "непрочитанное одинаковое для канала и сбрасывается прочтением", %{conn: conn} do
    author = Ecto.UUID.generate()
    reader = Ecto.UUID.generate()
    guild_id = Ecto.UUID.generate()

    %Messaging.Directory.User{}
    |> Ecto.Changeset.change(%{id: reader, nickname: "mira"})
    |> Repo.insert!()

    channel =
      %Channel{}
      |> Ecto.Changeset.change(%{guild_id: guild_id, kind: "text"})
      |> Repo.insert!()

    for user <- [author, reader] do
      %GuildMember{}
      |> Ecto.Changeset.change(%{guild_id: guild_id, user_id: user, role: "member"})
      |> Repo.insert!()
    end

    author_conn = authed(build_conn(), author, "lizzy")

    post(author_conn, "/channels/#{channel.id}/messages", %{"text" => "привет @mira"})

    mentioned =
      json_response(
        post(author_conn, "/channels/#{channel.id}/messages", %{"text" => "и @everyone"}),
        201
      )

    post(author_conn, "/channels/#{channel.id}/messages", %{"text" => "ещё"})

    reader_conn = authed(conn, reader, "mira")
    summary = json_response(get(reader_conn, "/me/unread"), 200)
    row = Enum.find(summary, &(&1["channelId"] == channel.id))
    assert row["unread"] == 3
    assert row["mentions"] == 2
    assert row["guildId"] == guild_id

    assert response(
             put(reader_conn, "/channels/#{channel.id}/read", %{"messageId" => mentioned["id"]}),
             204
           ) ==
             ""

    summary = json_response(get(reader_conn, "/me/unread"), 200)
    row = Enum.find(summary, &(&1["channelId"] == channel.id))
    assert row["unread"] == 1
    assert row["lastReadMessageId"] == mentioned["id"]
  end

  test "непрочитанное без строки пользователя не падает и считает упоминания", %{conn: conn} do
    author = Ecto.UUID.generate()
    reader = Ecto.UUID.generate()
    guild_id = Ecto.UUID.generate()

    channel =
      %Channel{}
      |> Ecto.Changeset.change(%{guild_id: guild_id, kind: "text"})
      |> Repo.insert!()

    for user <- [author, reader] do
      %GuildMember{}
      |> Ecto.Changeset.change(%{guild_id: guild_id, user_id: user, role: "member"})
      |> Repo.insert!()
    end

    author_conn = authed(build_conn(), author, "lizzy")
    post(author_conn, "/channels/#{channel.id}/messages", %{"text" => "привет @qa-bot"})
    post(author_conn, "/channels/#{channel.id}/messages", %{"text" => "@everyone го"})
    post(author_conn, "/channels/#{channel.id}/messages", %{"text" => "без упоминания"})

    reader_conn = authed(conn, reader, "qa-bot")
    summary = json_response(get(reader_conn, "/me/unread"), 200)
    row = Enum.find(summary, &(&1["channelId"] == channel.id))
    assert row["unread"] == 3
    assert row["mentions"] == 2

    assert json_response(get(reader_conn, "/dms"), 200) == []
  end
end
