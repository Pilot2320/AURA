defmodule Media.AdmissionTest do
  use ExUnit.Case, async: false

  test "self-hosted LiveKit отвергает старый токен и удаляет участника отозванной сессии" do
    keys = [
      :verify_sessions,
      :session_auth_url,
      :core_url,
      :messaging_url,
      :livekit_url,
      :livekit_admin
    ]

    old = for k <- keys, do: {k, Application.get_env(:media, k)}
    on_exit(fn -> for {k, v} <- old, do: Application.put_env(:media, k, v) end)
    sid = Ecto.UUID.generate()
    user = Ecto.UUID.generate()
    channel = Ecto.UUID.generate()
    revoked = user <> ":" <> Ecto.UUID.generate()

    server =
      start_supervised!(
        {Bandit,
         plug:
           {Media.SecurityUpstream, sid: sid, channel: channel, identity: revoked, owner: self()},
         port: 0}
      )

    {:ok, {_, port}} = ThousandIsland.listener_info(server)

    for key <- [:session_auth_url, :core_url, :messaging_url, :livekit_url],
        do: Application.put_env(:media, key, "http://127.0.0.1:#{port}")

    Application.put_env(:media, :verify_sessions, true)
    Application.put_env(:media, :livekit_admin, true)
    {:ok, token} = Media.LiveKit.Token.voice(user, "Tester", channel, sid)
    assert :ok = Media.Admission.token(token)
    valid = token
    {:ok, token} = Media.LiveKit.Token.voice(user, "Tester", channel, Ecto.UUID.generate())
    assert {:error, :unauthorized} = Media.Admission.token(token)
    {:ok, token} = Media.LiveKit.Token.voice(user, "Tester", channel)
    assert {:error, :unauthorized} = Media.Admission.token(token)
    assert :ok = Media.Security.reconcile()
    assert_receive :participant_removed

    denied =
      start_supervised!(
        Supervisor.child_spec({Bandit, plug: {Media.UpstreamStub, status: 403}, port: 0},
          id: :denied_core
        )
      )

    {:ok, {_, port}} = ThousandIsland.listener_info(denied)
    Application.put_env(:media, :core_url, "http://127.0.0.1:#{port}")
    assert {:error, :forbidden} = Media.Admission.token(valid)
  end
end
