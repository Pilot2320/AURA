defmodule Desktop.Application do
  @moduledoc false
  use Application

  @impl true
  def start(_type, _args) do
    File.mkdir_p!(Desktop.Catalog.dir())

    children = [
      {Phoenix.PubSub, name: Desktop.PubSub},
      DesktopWeb.Endpoint
    ]

    Supervisor.start_link(children, strategy: :one_for_one, name: Desktop.Supervisor)
  end

  @impl true
  def config_change(changed, _new, removed) do
    DesktopWeb.Endpoint.config_change(changed, removed)
    :ok
  end
end
