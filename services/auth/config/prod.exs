import Config

# Force using SSL in production. This also sets the "strict-security-transport" header,
# known as HSTS. If you have a health check endpoint, you may want to exclude it below.
# Note `:force_ssl` is required to be set at compile-time.
config :auth, AuthWeb.Endpoint,
  force_ssl: [
    rewrite_on: [:x_forwarded_proto],
    exclude: [
      # Internal service-to-service requests use plain HTTP on the Docker network.
      hosts: ["localhost", "127.0.0.1", "auth", "auth:4000"],
      paths: ["/health", "/auth/.well-known/jwks.json"]
    ]
  ]

config :auth, :secure_cookies, true

# Do not print debug messages in production
config :logger, level: :info

# Runtime production configuration, including reading
# of environment variables, is done on config/runtime.exs.
