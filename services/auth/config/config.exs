# This file is responsible for configuring your application
# and its dependencies with the aid of the Config module.
#
# This configuration file is loaded before any dependency and
# is restricted to this project.

# General application configuration
import Config

config :phoenix, :filter_parameters, ["password", "Password", "code", "Code"]

config :auth,
  ecto_repos: [Auth.Repo],
  generators: [timestamp_type: :utc_datetime_usec, binary_id: true],
  jwt_private_key_path: "priv/keys/dev_jwt.pem",
  internal_token: System.get_env("INTERNAL_TOKEN", "aura-dev-internal"),
  start_nats: true

# Configure the endpoint
config :auth, AuthWeb.Endpoint,
  url: [host: "localhost"],
  adapter: Bandit.PhoenixAdapter,
  render_errors: [
    formats: [json: AuthWeb.ErrorJSON],
    layout: false
  ],
  pubsub_server: Auth.PubSub,
  live_view: [signing_salt: "3bu7qP0T"]

# Configure Elixir's Logger
config :logger, :default_formatter,
  format: "$time $metadata[$level] $message\n",
  metadata: [:request_id, :user_id]

# Use Jason for JSON parsing in Phoenix
config :phoenix, :json_library, Jason

# Письма уходят по SMTP, HTTP-клиент Swoosh не нужен.
config :swoosh, :api_client, false

# Import environment specific config. This must remain at the bottom
# of this file so it overrides the configuration defined above.
import_config "#{config_env()}.exs"
