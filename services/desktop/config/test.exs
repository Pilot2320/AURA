import Config

config :desktop, releases_dir: Path.expand("../test/fixtures/releases", __DIR__)

config :desktop, DesktopWeb.Endpoint,
  http: [ip: {127, 0, 0, 1}, port: 4002],
  secret_key_base: "desktop-test-secret-key-base-not-for-production-use",
  server: false

config :logger, level: :warning
config :phoenix, :plug_init_mode, :runtime
