import Config

# Configure your database
#
# The MIX_TEST_PARTITION environment variable can be used
# to provide built-in test partitioning in CI environment.
# Run `mix help test` for more information.
config :auth, Auth.Repo,
  username: "aura",
  password: "aura",
  hostname: "localhost",
  database: "auth_test#{System.get_env("MIX_TEST_PARTITION")}",
  pool: Ecto.Adapters.SQL.Sandbox,
  pool_size: System.schedulers_online() * 2

# We don't run a server during test. If one is required,
# you can enable the server option below.
config :auth, AuthWeb.Endpoint,
  http: [ip: {127, 0, 0, 1}, port: 4002],
  secret_key_base: "4RCv3Kgd9YOAju6DCcXCHG7PnMlX0p1vfeGNuYBY7CVmlKUdxtV3vWnblLyKOUgV",
  server: false

# Print only warnings and errors during test
config :logger, level: :warning

config :auth,
  start_nats: false,
  internal_token: "aura-dev-internal",
  jwt_private_key_path: Path.expand("../test/support/keys/jwt_test.pem", __DIR__)

config :auth, :smtp,
  username: "test@aura.gg",
  password: "test",
  from: "test@aura.gg",
  from_name: "AURA"

config :auth, Auth.Mailer, adapter: Auth.TestMailer

# Initialize plugs at runtime for faster test compilation
config :phoenix, :plug_init_mode, :runtime

# Sort query params output of verified routes for robust url comparisons
config :phoenix,
  sort_verified_routes_query_params: true
