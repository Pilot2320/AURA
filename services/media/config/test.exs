import Config
config :media, verify_sessions: false, livekit_admin: false, check_upload_disk: false

# Configure your database
#
# The MIX_TEST_PARTITION environment variable can be used
# to provide built-in test partitioning in CI environment.
# Run `mix help test` for more information.
config :media, Media.Repo,
  username: "aura",
  password: "aura",
  hostname: "localhost",
  database: "media_test#{System.get_env("MIX_TEST_PARTITION")}",
  pool: Ecto.Adapters.SQL.Sandbox,
  pool_size: System.schedulers_online() * 2

# We don't run a server during test. If one is required,
# you can enable the server option below.
config :media, MediaWeb.Endpoint,
  http: [ip: {127, 0, 0, 1}, port: 4002],
  secret_key_base: "ga8DOrXXYQIU3x35qqfa9dZnWLv4dabwUk7XvcOpGVgQwI4zn3kAuwugdXy5dYkj",
  server: false

# Print only warnings and errors during test
config :logger, level: :warning

config :media,
  start_nats: false,
  start_jwks: false,
  messaging_url: nil,
  core_url: nil,
  upload_dir: Path.expand("../tmp/test_uploads", __DIR__),
  jwt_test_pem: File.read!(Path.expand("../test/support/keys/jwt_test.pem", __DIR__))

# Initialize plugs at runtime for faster test compilation
config :phoenix, :plug_init_mode, :runtime

# Sort query params output of verified routes for robust url comparisons
config :phoenix,
  sort_verified_routes_query_params: true
