# This file is responsible for configuring your application
# and its dependencies with the aid of the Config module.
#
# This configuration file is loaded before any dependency and
# is restricted to this project.

# General application configuration
import Config

config :core,
  ecto_repos: [Core.Repo],
  generators: [timestamp_type: :utc_datetime_usec, binary_id: true],
  jwks_url: System.get_env("AUTH_JWKS_URL", "http://127.0.0.1:4001/auth/.well-known/jwks.json"),
  auth_url: System.get_env("AUTH_URL", "http://127.0.0.1:4001"),
  media_url: System.get_env("MEDIA_URL", "http://127.0.0.1:4004"),
  messaging_url: System.get_env("MESSAGING_URL", "http://127.0.0.1:4003"),
  internal_token: System.get_env("INTERNAL_TOKEN", "aura-dev-internal"),
  start_nats: true,
  start_jwks: true

# Configure the endpoint
config :core, CoreWeb.Endpoint,
  url: [host: "localhost"],
  adapter: Bandit.PhoenixAdapter,
  render_errors: [
    formats: [json: CoreWeb.ErrorJSON],
    layout: false
  ],
  pubsub_server: Core.PubSub,
  live_view: [signing_salt: "jqEkpT4X"]

# Configure Elixir's Logger
config :logger, :default_formatter,
  format: "$time $metadata[$level] $message\n",
  metadata: [:request_id, :user_id]

# Use Jason for JSON parsing in Phoenix
config :phoenix, :json_library, Jason

# Import environment specific config. This must remain at the bottom
# of this file so it overrides the configuration defined above.
import_config "#{config_env()}.exs"
