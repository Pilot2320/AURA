defmodule Messaging.SocketSessionsTest do
  use ExUnit.Case, async: true

  test "истечение JWT закрывает соединение без действий клиента" do
    sid = Ecto.UUID.generate()
    MessagingWeb.Endpoint.subscribe("session_socket:" <> sid)

    Messaging.SocketSessions.watch(
      self(),
      Ecto.UUID.generate(),
      sid,
      System.system_time(:second) - 1
    )

    assert_receive %Phoenix.Socket.Broadcast{
      event: "disconnect",
      topic: "session_socket:" <> ^sid
    }
  end

  test "отзыв сессии не закрывает другие устройства" do
    user = Ecto.UUID.generate()
    first = Ecto.UUID.generate()
    second = Ecto.UUID.generate()

    for sid <- [first, second] do
      MessagingWeb.Endpoint.subscribe("session_socket:" <> sid)
      Messaging.SocketSessions.watch(self(), user, sid, System.system_time(:second) + 100)
    end

    Messaging.SocketSessions.revoke(first)

    assert_receive %Phoenix.Socket.Broadcast{
      event: "disconnect",
      topic: "session_socket:" <> ^first
    }

    refute_receive %Phoenix.Socket.Broadcast{
      event: "disconnect",
      topic: "session_socket:" <> ^second
    }
  end
end
