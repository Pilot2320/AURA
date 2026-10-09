import Config

if System.get_env("PHX_SERVER") do
  config :desktop, DesktopWeb.Endpoint, server: true
end

if config_env() == :prod do
  secret_key_base =
    System.get_env("SECRET_KEY_BASE") ||
      raise "environment variable SECRET_KEY_BASE is missing."

  host = System.get_env("PHX_HOST") || "example.com"
  releases = System.get_env("DESKTOP_RELEASES_DIR", "/aura/services/desktop/priv/releases")

  config :desktop,
    releases_dir: releases,
    public_base_url: System.get_env("PUBLIC_BASE_URL", "https://#{host}")

  config :desktop, DesktopWeb.Endpoint,
    url: [host: host, port: 443, scheme: "https"],
    http: [ip: {0, 0, 0, 0, 0, 0, 0, 0}, port: String.to_integer(System.get_env("PORT", "4000"))],
    secret_key_base: secret_key_base
end
