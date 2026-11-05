defmodule MessagingWeb.SecurityRegressionTest do
  use MessagingWeb.ConnCase, async: false
  alias Messaging.Repo
  alias Messaging.Directory.{Channel, GuildMember}

  setup do
    user = Ecto.UUID.generate()
    guild = Ecto.UUID.generate()
    Repo.insert!(%GuildMember{guild_id: guild, user_id: user, role: "member"})
    channel = Repo.insert!(%Channel{guild_id: guild, kind: "text"})
    %{user: user, guild: guild, channel: channel.id}
  end

  test "kicked author cannot edit or broadcast", %{user: user, guild: guild, channel: channel} do
    {:ok, message, _} = Messaging.Chat.create_message(channel, user, %{"text" => "original"})

    :ok =
      Messaging.Projections.apply("guild.member_left", %{"guildId" => guild, "userId" => user})

    MessagingWeb.Endpoint.subscribe("channel:" <> channel)

    conn =
      authed(build_conn(), user) |> patch("/messages/#{message.id}", %{text: "after removal"})

    assert json_response(conn, 403)["error"]["code"] == "forbidden"
    assert Repo.get!(Messaging.Chat.Message, message.id).text == "original"
    refute_receive %Phoenix.Socket.Broadcast{event: "message:updated"}
  end

  test "create and edit enforce byte limit, including Unicode", %{user: user, channel: channel} do
    max_text = String.duplicate("я", 8_000)
    assert {:ok, message, _} = Messaging.Chat.create_message(channel, user, %{"text" => max_text})

    for text <- [max_text <> "я", String.duplicate("x", 500_000), 123, %{}] do
      assert {:error, %Ecto.Changeset{}} =
               Messaging.Chat.create_message(channel, user, %{"text" => text})

      assert {:error, %Ecto.Changeset{}} =
               Messaging.Chat.update_message(message.id, user, %{"text" => text})
    end

    assert Repo.get!(Messaging.Chat.Message, message.id).text == max_text

    assert {:ok, _, _} =
             Messaging.Chat.update_message(message.id, user, %{"text" => "small edit"})

    assert {:error, %Ecto.Changeset{}} =
             Messaging.Chat.create_message(channel, user, %{
               "text" => "text",
               "attachments" => List.duplicate(%{}, 11)
             })
  end

  test "edit quota is per author across messages; rejected edit has no effects", %{
    user: user,
    channel: channel
  } do
    {:ok, first, _} = Messaging.Chat.create_message(channel, user, %{"text" => "first"})
    {:ok, second, _} = Messaging.Chat.create_message(channel, user, %{"text" => "second"})

    for _ <- 1..10,
        do:
          assert(
            {:ok, _, _} = Messaging.Chat.update_message(first.id, user, %{"text" => "allowed"})
          )

    MessagingWeb.Endpoint.subscribe("channel:" <> channel)
    conn = authed(build_conn(), user) |> patch("/messages/#{second.id}", %{text: "over quota"})
    assert json_response(conn, 429)["error"]["code"] == "rate_limited"
    assert Repo.get!(Messaging.Chat.Message, second.id).text == "second"
    refute_receive %Phoenix.Socket.Broadcast{event: "message:updated"}
  end
end
