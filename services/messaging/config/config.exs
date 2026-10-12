# This file is responsible for configuring your application
# and its dependencies with the aid of the Config module.
#
# This configuration file is loaded before any dependency and
# is restricted to this project.

# General application configuration
import Config

config :messaging,
  ecto_repos: [Messaging.Repo],
  generators: [timestamp_type: :utc_datetime_usec, binary_id: true],
  jwks_url: System.get_env("AUTH_JWKS_URL", "http://127.0.0.1:4001/auth/.well-known/jwks.json"),
  media_url: System.get_env("MEDIA_URL", "http://127.0.0.1:4004"),
  core_url: System.get_env("CORE_URL", "http://127.0.0.1:4002"),
  internal_token: System.get_env("INTERNAL_TOKEN", "aura-dev-internal"),
  start_nats: true,
  start_jwks: true

# Configure the endpoint
config :messaging, MessagingWeb.Endpoint,
  url: [host: "localhost"],
  adapter: Bandit.PhoenixAdapter,
  render_errors: [
    formats: [json: MessagingWeb.ErrorJSON],
    layout: false
  ],
  pubsub_server: Messaging.PubSub,
  live_view: [signing_salt: "hJJi6mMp"]

# Configure Elixir's Logger
config :logger, :default_formatter,
  format: "$time $metadata[$level] $message\n",
  metadata: [:request_id, :user_id]

# Use Jason for JSON parsing in Phoenix
config :phoenix, :json_library, Jason

# Import environment specific config. This must remain at the bottom
# of this file so it overrides the configuration defined above.
import_config "#{config_env()}.exs"
