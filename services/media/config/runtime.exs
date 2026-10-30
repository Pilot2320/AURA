import Config

# config/runtime.exs is executed for all environments, including
# during releases. It is executed after compilation and before the
# system starts, so it is typically used to load production configuration
# and secrets from environment variables or elsewhere. Do not define
# any compile-time configuration in here, as it won't be applied.
# The block below contains prod specific runtime configuration.

# ## Using releases
#
# If you use `mix release`, you need to explicitly enable the server
# by passing the PHX_SERVER=true when you start it:
#
#     PHX_SERVER=true bin/media start
#
# Alternatively, you can use `mix phx.gen.release` to generate a `bin/server`
# script that automatically sets the env var above.
if System.get_env("PHX_SERVER") do
  config :media, MediaWeb.Endpoint, server: true
end

if config_env() == :prod do
  # Внутренний токен между сервисами: не задан, короткий или публичный «aura-dev-internal» — сервис не стартует.
  # Раньше без переменной молча брался «aura-dev-internal», и служебные маршруты открывал любой, кто знает это слово
  internal_token = System.get_env("INTERNAL_TOKEN", "") |> String.trim() |> String.trim("\"")

  if byte_size(internal_token) < 16 or internal_token == "aura-dev-internal" do
    raise "INTERNAL_TOKEN: задайте общий для всех сервисов случайный секрет не короче 16 символов"
  end

  # Ключи LiveKit: с пустым секретом подпись токенов и вебхуков LiveKit подделывается — без них media не стартует
  livekit_api_key = System.get_env("LIVEKIT_API_KEY", "")
  livekit_api_secret = System.get_env("LIVEKIT_API_SECRET", "")

  if livekit_api_key == "" or byte_size(livekit_api_secret) < 32 do
    raise "LIVEKIT_API_KEY и LIVEKIT_API_SECRET (не короче 32 символов) обязательны"
  end

  config :media,
    jwks_url: System.get_env("AUTH_JWKS_URL", "http://auth:4000/auth/.well-known/jwks.json"),
    internal_token: internal_token,
    upload_dir: System.get_env("UPLOAD_DIR", "/aura/services/media/priv/uploads"),
    livekit_url: System.get_env("LIVEKIT_URL", "ws://livekit:7880"),
    livekit_public_url:
      System.get_env(
        "LIVEKIT_PUBLIC_URL",
        "wss://lk.#{System.get_env("PHX_HOST", "auraoff.space")}"
      ),
    livekit_api_key: livekit_api_key,
    livekit_api_secret: livekit_api_secret,
    messaging_url: System.get_env("MESSAGING_URL", "http://messaging:4000"),
    core_url: System.get_env("CORE_URL", "http://core:4000"),
    upload_daily_bytes: String.to_integer(System.get_env("UPLOAD_DAILY_BYTES", "524288000")),
    upload_storage_bytes:
      String.to_integer(System.get_env("UPLOAD_STORAGE_BYTES", "10737418240")),
    upload_parallel_user: 2,
    upload_parallel_total: 8,
    upload_timeout_ms: 120_000

  database_url =
    System.get_env("DATABASE_URL") ||
      raise """
      environment variable DATABASE_URL is missing.
      For example: ecto://USER:PASS@HOST/DATABASE
      """

  maybe_ipv6 = if System.get_env("ECTO_IPV6") in ~w(true 1), do: [:inet6], else: []

  config :media, Media.Repo,
    # ssl: true,
    url: database_url,
    pool_size: String.to_integer(System.get_env("POOL_SIZE") || "10"),
    # For machines with several cores, consider starting multiple pools of `pool_size`
    # pool_count: 4,
    socket_options: maybe_ipv6

  # The secret key base is used to sign/encrypt cookies and other secrets.
  # A default value is used in config/dev.exs and config/test.exs but you
  # want to use a different value for prod and you most likely don't want
  # to check this value into version control, so we use an environment
  # variable instead.
  secret_key_base =
    System.get_env("SECRET_KEY_BASE") ||
      raise """
      environment variable SECRET_KEY_BASE is missing.
      You can generate one by calling: mix phx.gen.secret
      """

  host = System.get_env("PHX_HOST") || "example.com"

  config :media, :dns_cluster_query, System.get_env("DNS_CLUSTER_QUERY")

  config :media, MediaWeb.Endpoint,
    url: [host: host, port: 443, scheme: "https"],
    http: [
      # Enable IPv6 and bind on all interfaces.
      # Set it to  {0, 0, 0, 0, 0, 0, 0, 1} for local network only access.
      # See the documentation on https://hexdocs.pm/bandit/Bandit.html#t:options/0
      # for details about using IPv6 vs IPv4 and loopback vs public addresses.
      ip: {0, 0, 0, 0, 0, 0, 0, 0},
      port: String.to_integer(System.get_env("PORT", "4000"))
    ],
    secret_key_base: secret_key_base

  # ## SSL Support
  #
  # To get SSL working, you will need to add the `https` key
  # to your endpoint configuration:
  #
  #     config :media, MediaWeb.Endpoint,
  #       https: [
  #         ...,
  #         port: 443,
  #         cipher_suite: :strong,
  #         keyfile: System.get_env("SOME_APP_SSL_KEY_PATH"),
  #         certfile: System.get_env("SOME_APP_SSL_CERT_PATH")
  #       ]
  #
  # The `cipher_suite` is set to `:strong` to support only the
  # latest and more secure SSL ciphers. This means old browsers
  # and clients may not be supported. You can set it to
  # `:compatible` for wider support.
  #
  # `:keyfile` and `:certfile` expect an absolute path to the key
  # and cert in disk or a relative path inside priv, for example
  # "priv/ssl/server.key". For all supported SSL configuration
  # options, see https://hexdocs.pm/plug/Plug.SSL.html#configure/1
  #
  # We also recommend setting `force_ssl` in your config/prod.exs,
  # ensuring no data is ever sent via http, always redirecting to https:
  #
  #     config :media, MediaWeb.Endpoint,
  #       force_ssl: [hsts: true]
  #
  # Check `Plug.SSL` for all available options in `force_ssl`.
end
