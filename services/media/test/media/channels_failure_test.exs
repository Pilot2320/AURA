defmodule Media.ChannelsFailureTest do
  use ExUnit.Case, async: false
  import ExUnit.CaptureLog

  setup do
    old = for key <- [:messaging_url, :core_url], do: {key, Application.get_env(:media, key)}
    on_exit(fn -> for {key, value} <- old, do: Application.put_env(:media, key, value) end)
    :ok
  end

  defp upstream(status, id) do
    pid =
      start_supervised!(
        Supervisor.child_spec({Bandit, plug: {Media.UpstreamStub, status: status}, port: 0},
          id: id
        )
      )

    {:ok, {_, port}} = ThousandIsland.listener_info(pid)
    "http://127.0.0.1:#{port}"
  end

  test "отказ messaging и сбой core дают unavailable, а не forbidden" do
    Application.put_env(:media, :messaging_url, upstream(403, :messaging))
    Application.put_env(:media, :core_url, upstream(503, :core))
    user = Ecto.UUID.generate()
    guild = Ecto.UUID.generate()

    assert capture_log(fn ->
             assert {:error, :unavailable} = Media.Channels.check_member(user, guild)
           end) =~ "503"

    assert capture_log(fn ->
             assert {:error, :unavailable} = Media.Channels.authorize(user, Ecto.UUID.generate())
           end) =~ "503"
  end

  test "неверный INTERNAL_TOKEN даёт unavailable и диагностику" do
    Application.put_env(:media, :messaging_url, upstream(401, :messaging))
    Application.put_env(:media, :core_url, nil)

    assert capture_log(fn ->
             assert {:error, :unavailable} =
                      Media.Channels.check_member(Ecto.UUID.generate(), Ecto.UUID.generate())
           end) =~ "INTERNAL_TOKEN"
  end

  test "настоящий запрет доступа остаётся forbidden" do
    Application.put_env(:media, :messaging_url, upstream(403, :messaging))
    Application.put_env(:media, :core_url, upstream(403, :core))

    assert {:error, :forbidden} =
             Media.Channels.check_member(Ecto.UUID.generate(), Ecto.UUID.generate())
  end

  test "malformed successful upstream response is unavailable with diagnostics" do
    server =
      start_supervised!(
        {Bandit, plug: {Media.UpstreamStub, status: 200, body: "not json"}, port: 0}
      )

    {:ok, {_, port}} = ThousandIsland.listener_info(server)
    Application.put_env(:media, :messaging_url, "http://127.0.0.1:#{port}")
    Application.put_env(:media, :core_url, nil)

    assert capture_log(fn ->
             assert {:error, :unavailable} =
                      Media.Channels.check_member(Ecto.UUID.generate(), Ecto.UUID.generate())
           end) =~ "malformed JSON"
  end
end
