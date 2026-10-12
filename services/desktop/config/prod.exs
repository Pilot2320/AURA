import Config

config :desktop, DesktopWeb.Endpoint,
  force_ssl: [
    rewrite_on: [:x_forwarded_proto],
    exclude: [
      hosts: [
        "localhost",
        "127.0.0.1",
        "desktop",
        "auth",
        "core",
        "messaging",
        "media",
        "host.docker.internal"
      ]
    ]
  ]

config :logger, level: :info
