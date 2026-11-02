import Config
config :core, verify_sessions: false
config :core, start_economy_worker: false

# Configure your database
#
# The MIX_TEST_PARTITION environment variable can be used
# to provide built-in test partitioning in CI environment.
# Run `mix help test` for more information.
config :core, Core.Repo,
  username: "aura",
  password: "aura",
  hostname: "localhost",
  database: "core_test#{System.get_env("MIX_TEST_PARTITION")}",
  pool: Ecto.Adapters.SQL.Sandbox,
  pool_size: System.schedulers_online() * 2

# We don't run a server during test. If one is required,
# you can enable the server option below.
config :core, CoreWeb.Endpoint,
  http: [ip: {127, 0, 0, 1}, port: 4002],
  secret_key_base: "h834pY3YK6n4uSBM+YUsukpH4m4wHRkOmHVoS+7NOgFTgu6kuHuv/DdLbUjW5X6k",
  server: false

# Print only warnings and errors during test
config :logger, level: :warning

config :core,
  start_nats: false,
  start_jwks: false,
  auth_password: :test,
  auth_url: nil,
  media_url: nil,
  messaging_url: nil,
  internal_token: "aura-dev-internal",
  jwt_test_pem: File.read!(Path.expand("../test/support/keys/jwt_test.pem", __DIR__))

# Initialize plugs at runtime for faster test compilation
config :phoenix, :plug_init_mode, :runtime

# Sort query params output of verified routes for robust url comparisons
config :phoenix,
  sort_verified_routes_query_params: true
