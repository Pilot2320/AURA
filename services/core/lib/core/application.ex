defmodule Core.Application do
  # See https://hexdocs.pm/elixir/Application.html
  # for more information on OTP Applications
  @moduledoc false

  use Application

  @impl true
  def start(_type, _args) do
    children =
      [
        CoreWeb.Telemetry,
        Core.Repo,
        {DNSCluster, query: Application.get_env(:core, :dns_cluster_query) || :ignore},
        {Phoenix.PubSub, name: Core.PubSub}
      ] ++
        jwks_children() ++
        [Core.EconomyRateLimit, CoreWeb.Endpoint] ++ economy_children() ++ nats_children()

    opts = [strategy: :one_for_one, name: Core.Supervisor, max_restarts: 20, max_seconds: 30]
    Supervisor.start_link(children, opts)
  end

  defp jwks_children do
    if Application.get_env(:core, :start_jwks, true),
      do: [{Core.Auth.Jwks, time_interval: 60_000}],
      else: []
  end

  defp economy_children do
    if Application.get_env(:core, :start_economy_worker, true), do: [Core.EconomyWorker], else: []
  end

  defp nats_children do
    if Application.get_env(:core, :start_nats, true) do
      [
        {Gnat.ConnectionSupervisor,
         %{
           name: :gnat,
           connection_settings: [%{host: System.get_env("NATS_HOST", "127.0.0.1"), port: 4222}]
         }},
        Core.Events.Consumer
      ]
    else
      []
    end
  end

  # Tell Phoenix to update the endpoint configuration
  # whenever the application is updated.
  @impl true
  def config_change(changed, _new, removed) do
    CoreWeb.Endpoint.config_change(changed, removed)
    :ok
  end
end
