defmodule Messaging.Application do
  # See https://hexdocs.pm/elixir/Application.html
  # for more information on OTP Applications
  @moduledoc false

  use Application

  @impl true
  def start(_type, _args) do
    Messaging.RateLimit.setup()

    children =
      [
        MessagingWeb.Telemetry,
        Messaging.Repo,
        {DNSCluster, query: Application.get_env(:messaging, :dns_cluster_query) || :ignore},
        {Phoenix.PubSub, name: Messaging.PubSub},
        MessagingWeb.Presence
      ] ++
        jwks_children() ++
        [
          {Task.Supervisor, name: Messaging.SessionChecks},
          Messaging.SocketSessions,
          MessagingWeb.Endpoint
        ] ++
        nats_children() ++ reminder_children()

    opts = [
      strategy: :rest_for_one,
      name: Messaging.Supervisor,
      max_restarts: 20,
      max_seconds: 30
    ]

    Supervisor.start_link(children, opts)
  end

  defp jwks_children do
    if Application.get_env(:messaging, :start_jwks, true),
      do: [{Messaging.Auth.Jwks, time_interval: 60_000}],
      else: []
  end

  defp reminder_children do
    if Application.get_env(:messaging, :start_reminders, true),
      do: [Messaging.Places.Reminders],
      else: []
  end

  defp nats_children do
    if Application.get_env(:messaging, :start_nats, true) do
      [
        {Gnat.ConnectionSupervisor,
         %{
           name: :gnat,
           connection_settings: [%{host: System.get_env("NATS_HOST", "127.0.0.1"), port: 4222}]
         }},
        Messaging.Events.Consumer
      ]
    else
      []
    end
  end

  # Tell Phoenix to update the endpoint configuration
  # whenever the application is updated.
  @impl true
  def config_change(changed, _new, removed) do
    MessagingWeb.Endpoint.config_change(changed, removed)
    :ok
  end
end
