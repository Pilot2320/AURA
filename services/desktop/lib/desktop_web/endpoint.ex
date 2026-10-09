defmodule DesktopWeb.Endpoint do
  use Phoenix.Endpoint, otp_app: :desktop

  @session_options [
    store: :cookie,
    key: "_desktop_key",
    signing_salt: "desktop-session-salt",
    same_site: "Lax"
  ]

  plug Plug.RequestId
  plug Plug.Telemetry, event_prefix: [:phoenix, :endpoint]

  plug Plug.Parsers,
    parsers: [:urlencoded, :multipart, :json],
    pass: ["*/*"],
    json_decoder: Phoenix.json_library()

  plug Plug.MethodOverride
  plug Plug.Head
  plug Plug.Session, @session_options
  plug DesktopWeb.Router
end
