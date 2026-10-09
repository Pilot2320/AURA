import Config

config :desktop,
  releases_dir: Path.expand("../priv/releases", __DIR__),
  public_base_url: System.get_env("PUBLIC_BASE_URL", "")

config :desktop, DesktopWeb.Endpoint,
  url: [host: "localhost"],
  adapter: Bandit.PhoenixAdapter,
  render_errors: [formats: [json: DesktopWeb.ErrorJSON], layout: false],
  pubsub_server: Desktop.PubSub

config :logger, :default_formatter,
  format: "$time $metadata[$level] $message\n",
  metadata: [:request_id]

config :phoenix, :json_library, Jason

import_config "#{config_env()}.exs"
