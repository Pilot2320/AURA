defmodule Media.Application do
  # See https://hexdocs.pm/elixir/Application.html
  # for more information on OTP Applications
  @moduledoc false

  use Application

  @impl true
  def start(_type, _args) do
    Elixir.File.mkdir_p!(Application.fetch_env!(:media, :upload_dir))

    children =
      [
        MediaWeb.Telemetry,
        Media.Repo,
        {DNSCluster, query: Application.get_env(:media, :dns_cluster_query) || :ignore},
        {Phoenix.PubSub, name: Media.PubSub}
      ] ++
        jwks_children() ++
        [Media.UploadWatchdog, MediaWeb.Endpoint] ++ security_children() ++ nats_children()

    opts = [strategy: :one_for_one, name: Media.Supervisor, max_restarts: 20, max_seconds: 30]
    Supervisor.start_link(children, opts)
  end

  defp jwks_children do
    if Application.get_env(:media, :start_jwks, true),
      do: [{Media.Auth.Jwks, time_interval: 60_000}],
      else: []
  end

  defp security_children do
    if Application.get_env(:media, :livekit_admin, true), do: [Media.Security], else: []
  end

  defp nats_children do
    if Application.get_env(:media, :start_nats, true) do
      [
        {Gnat.ConnectionSupervisor,
         %{
           name: :gnat,
           connection_settings: [%{host: System.get_env("NATS_HOST", "127.0.0.1"), port: 4222}]
         }},
        Media.Events.Bootstrap,
        Media.SecurityConsumer
      ]
    else
      []
    end
  end

  # Tell Phoenix to update the endpoint configuration
  # whenever the application is updated.
  @impl true
  def config_change(changed, _new, removed) do
    MediaWeb.Endpoint.config_change(changed, removed)
    :ok
  end
end
