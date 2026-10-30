# This file is responsible for configuring your application
# and its dependencies with the aid of the Config module.
#
# This configuration file is loaded before any dependency and
# is restricted to this project.

# General application configuration
import Config
config :os_mon, start_cpu_sup: false, start_memsup: false, start_os_sup: false

config :media,
  ecto_repos: [Media.Repo],
  generators: [timestamp_type: :utc_datetime_usec, binary_id: true],
  jwks_url: System.get_env("AUTH_JWKS_URL", "http://127.0.0.1:4001/auth/.well-known/jwks.json"),
  internal_token: System.get_env("INTERNAL_TOKEN", "aura-dev-internal"),
  upload_dir: Path.expand("../priv/uploads", __DIR__),
  livekit_url: System.get_env("LIVEKIT_URL", "ws://127.0.0.1:7880"),
  livekit_public_url: System.get_env("LIVEKIT_PUBLIC_URL", "ws://127.0.0.1:7880"),
  livekit_api_key: System.get_env("LIVEKIT_API_KEY", "devkey"),
  livekit_api_secret: System.get_env("LIVEKIT_API_SECRET", "devsecret-must-be-at-least-32-chars"),
  messaging_url: System.get_env("MESSAGING_URL", "http://127.0.0.1:4003"),
  core_url: System.get_env("CORE_URL", "http://127.0.0.1:4002"),
  start_nats: true,
  start_jwks: true

# Configure the endpoint
config :media, MediaWeb.Endpoint,
  url: [host: "localhost"],
  adapter: Bandit.PhoenixAdapter,
  render_errors: [
    formats: [json: MediaWeb.ErrorJSON],
    layout: false
  ],
  pubsub_server: Media.PubSub,
  live_view: [signing_salt: "FqAHbvra"]

# Configure Elixir's Logger
config :logger, :default_formatter,
  format: "$time $metadata[$level] $message\n",
  metadata: [:request_id, :user_id]

# Use Jason for JSON parsing in Phoenix
config :phoenix, :json_library, Jason

# Import environment specific config. This must remain at the bottom
# of this file so it overrides the configuration defined above.
import_config "#{config_env()}.exs"
