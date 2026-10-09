import Config

config :desktop, DesktopWeb.Endpoint,
  force_ssl: [
    rewrite_on: [:x_forwarded_proto],
    exclude: [hosts: ["localhost", "127.0.0.1", "desktop"]]
  ]

config :logger, level: :info
