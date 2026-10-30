defmodule Messaging.FrontendFeaturesTest do
  use MessagingWeb.ConnCase, async: true
  alias Messaging.Repo
  alias Messaging.Directory.{Channel, GuildMember}

  setup %{conn: conn} do
    a = Ecto.UUID.generate()
    b = Ecto.UUID.generate()
    guild = Ecto.UUID.generate()

    for user <- [a, b],
        do: Repo.insert!(%GuildMember{guild_id: guild, user_id: user, role: "member"})

    channel = Repo.insert!(%Channel{guild_id: guild, kind: "text"})
    %{a: a, b: b, guild: guild, channel: channel.id, conn: authed(conn, a)}
  end

  test "каналы, участники и профиль рассылаются без email", %{a: a, guild: guild} do
    MessagingWeb.Endpoint.subscribe("guild:" <> guild)
    channel = Ecto.UUID.generate()

    assert :ok =
             Messaging.Projections.apply("channel.created", %{
               "channelId" => channel,
               "guildId" => guild,
               "kind" => "text"
             })

    assert_receive %Phoenix.Socket.Broadcast{event: "channel:created", payload: %{id: ^channel}}

    assert :ok =
             Messaging.Projections.apply("user.updated", %{
               "userId" => a,
               "email" => "private@example.test"
             })

    assert_receive %Phoenix.Socket.Broadcast{
      event: "user:updated",
      payload: %{userId: ^a} = payload
    }

    refute Map.has_key?(payload, :email)

    assert :ok =
             Messaging.Projections.apply("guild.member_updated", %{
               "guildId" => guild,
               "userId" => a,
               "role" => "officer"
             })

    assert_receive %Phoenix.Socket.Broadcast{event: "member:changed", payload: %{role: "officer"}}
    assert Messaging.Membership.role(a, channel) == "officer"
  end

  test "новая личка сообщается получателю только один раз", %{a: a, b: b} do
    MessagingWeb.Endpoint.subscribe("user:" <> b)
    assert {:ok, %{id: id}} = Messaging.Chat.open_dm(a, b)
    assert_receive %Phoenix.Socket.Broadcast{event: "dm:created", payload: %{id: ^id, userId: ^a}}
    assert {:ok, %{id: ^id}} = Messaging.Chat.open_dm(a, b)
    refute_receive %Phoenix.Socket.Broadcast{event: "dm:created"}

    assert %{"text" => "Первое сообщение"} =
             json_response(
               post(authed(build_conn(), a), "/channels/#{id}/messages", %{
                 text: "Первое сообщение"
               }),
               201
             )

    assert_receive %Phoenix.Socket.Broadcast{event: "message:created", payload: %{channelId: ^id}}
  end

  test "места общие, проверяют доступ, поля и владельца фото", %{
    conn: conn,
    a: a,
    b: b,
    channel: chat
  } do
    MessagingWeb.Endpoint.subscribe("channel:" <> chat)
    path = "/chats/#{chat}/places"

    %{"id" => id, "createdBy" => ^a} =
      place =
      json_response(
        post(conn, path, %{title: "Кофейня", category: "coffee", status: "want", photos: []}),
        201
      )

    assert_receive %Phoenix.Socket.Broadcast{event: "place:changed"}
    assert [^place] = json_response(get(authed(build_conn(), b), path), 200)
    assert json_response(get(authed(build_conn(), Ecto.UUID.generate()), path), 403)

    for invalid <- [
          %{title: ""},
          %{rating: 6},
          %{link: "javascript:alert(1)"},
          %{photos: [%{fileId: "bad"}]}
        ] do
      assert json_response(patch(conn, "/places/#{id}", invalid), 422)
    end

    foreign = Ecto.UUID.generate()

    :ok =
      Messaging.Files.upsert(%{
        "fileId" => foreign,
        "ownerId" => b,
        "kind" => "image",
        "name" => "x",
        "url" => "/x",
        "contentType" => "image/png",
        "sizeBytes" => 1
      })

    assert json_response(
             patch(conn, "/places/#{id}", %{
               photos: [%{fileId: foreign, url: "https://evil.test"}]
             }),
             403
           )

    assert %{"status" => "visited", "rating" => 5} =
             json_response(
               patch(authed(build_conn(), b), "/places/#{id}", %{status: "visited", rating: 5}),
               200
             )

    own = Ecto.UUID.generate()

    :ok =
      Messaging.Files.upsert(%{
        "fileId" => own,
        "ownerId" => a,
        "kind" => "image",
        "name" => "trusted",
        "url" => "/trusted",
        "contentType" => "image/png",
        "sizeBytes" => 1
      })

    assert %{"photos" => [%{"name" => "trusted"}]} =
             json_response(
               patch(conn, "/places/#{id}", %{photos: [%{fileId: own, name: "forged"}]}),
               200
             )

    assert %{"photos" => [%{"name" => "trusted"}]} =
             json_response(
               patch(authed(build_conn(), b), "/places/#{id}", %{
                 title: "Общее место",
                 photos: [%{fileId: own, name: "forged"}]
               }),
               200
             )

    assert json_response(delete(conn, "/places/not-an-id"), 404)
    assert response(delete(conn, "/places/#{id}"), 204) == ""
    assert json_response(get(conn, path), 200) == []
  end

  test "напоминания за 2 часа и 15 минут без повторов", %{a: a, channel: chat} do
    now = DateTime.utc_now()
    planned = DateTime.add(now, 3600)

    {:ok, _} =
      Messaging.Places.create(chat, a, %{
        "title" => "План",
        "status" => "planned",
        "category" => "other",
        "planned_at" => planned
      })

    MessagingWeb.Endpoint.subscribe("user:" <> a)
    Messaging.Places.Reminders.deliver(now)
    assert_receive %Phoenix.Socket.Broadcast{event: "place:reminder", payload: %{minutes: 120}}
    Messaging.Places.Reminders.deliver(now)
    refute_receive %Phoenix.Socket.Broadcast{event: "place:reminder"}
    Messaging.Places.Reminders.deliver(DateTime.add(planned, -800))
    assert_receive %Phoenix.Socket.Broadcast{event: "place:reminder", payload: %{minutes: 15}}
  end

  test "любой зритель читает чат эфира, только ведущий модерирует чужие сообщения", %{
    a: host,
    b: viewer
  } do
    id = Ecto.UUID.generate()
    assert {:ok, _} = Messaging.StreamChats.ensure(id, host)
    assert {:ok, message, _} = Messaging.Chat.create_message(id, viewer, %{"text" => "Привет"})
    assert {:error, :forbidden} = Messaging.Chat.delete_message(message.id, Ecto.UUID.generate())
    assert {:ok, _} = Messaging.Chat.delete_message(message.id, host)
  end

  test "тип голосового сохраняется; чужой файл и неверный note отвергаются", %{
    a: a,
    b: b,
    channel: channel
  } do
    file = Ecto.UUID.generate()

    :ok =
      Messaging.Files.upsert(%{
        "fileId" => file,
        "ownerId" => a,
        "kind" => "audio",
        "name" => "recording.webm",
        "url" => "/stored",
        "contentType" => "audio/webm",
        "sizeBytes" => 5
      })

    params = %{"attachments" => [%{"file_id" => file, "note" => "voice"}]}
    assert {:ok, message, reactions} = Messaging.Chat.create_message(channel, a, params)

    assert %{attachments: [%{kind: "audio", note: "voice", url: url}]} =
             MessagingWeb.MessageJSON.show(%{message: message, reactions: reactions})

    assert url =~ "/api/media/files/"
    assert {:error, :forbidden} = Messaging.Chat.create_message(channel, b, params)

    assert {:error, %Ecto.Changeset{}} =
             Messaging.Chat.create_message(channel, a, %{
               "attachments" => [%{"file_id" => file, "note" => "circle"}]
             })
  end
end
