defmodule Auth.Application do
  # See https://hexdocs.pm/elixir/Application.html
  # for more information on OTP Applications
  @moduledoc false

  use Application

  @impl true
  def start(_type, _args) do
    Auth.Keys.load!()

    children =
      [
        AuthWeb.Telemetry,
        Auth.Repo,
        Auth.RateLimit,
        {Task.Supervisor, name: Auth.ResetMail, max_children: 16},
        {DNSCluster, query: Application.get_env(:auth, :dns_cluster_query) || :ignore},
        {Phoenix.PubSub, name: Auth.PubSub},
        AuthWeb.Endpoint
      ] ++ nats_children()

    opts = [strategy: :one_for_one, name: Auth.Supervisor, max_restarts: 20, max_seconds: 30]
    Supervisor.start_link(children, opts)
  end

  defp nats_children do
    if Application.get_env(:auth, :start_nats, true) do
      [
        {Gnat.ConnectionSupervisor,
         %{
           name: :gnat,
           connection_settings: [%{host: System.get_env("NATS_HOST", "127.0.0.1"), port: 4222}]
         }},
        Auth.Events.Bootstrap,
        Auth.Events.Consumer
      ]
    else
      []
    end
  end

  # Tell Phoenix to update the endpoint configuration
  # whenever the application is updated.
  @impl true
  def config_change(changed, _new, removed) do
    AuthWeb.Endpoint.config_change(changed, removed)
    :ok
  end
end
