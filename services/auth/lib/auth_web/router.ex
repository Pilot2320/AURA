defmodule AuthWeb.Router do
  use AuthWeb, :router

  pipeline :api do
    plug :accepts, ["json"]
    plug :fetch_cookies
    plug AuraCommon.SnakeCasePlug
  end

  pipeline :auth do
    plug AuthWeb.Plugs.RequireAuth
  end

  pipeline :internal do
    plug AuthWeb.Plugs.Internal
  end

  scope "/", AuthWeb do
    pipe_through :api

    get "/health", HealthController, :show
    post "/auth/register", SessionController, :register
    post "/auth/login", SessionController, :login
    post "/auth/password/reset/request", PasswordResetController, :request
    post "/auth/password/reset/confirm", PasswordResetController, :confirm
    post "/auth/email/verify", SessionController, :verify_email
    post "/auth/email/resend", SessionController, :resend_email
    post "/auth/refresh", SessionController, :refresh
    post "/auth/logout", SessionController, :logout
    get "/auth/.well-known/jwks.json", SessionController, :jwks
  end

  scope "/", AuthWeb do
    pipe_through [:api, :auth]

    get "/auth/settings", SettingsController, :show
    patch "/auth/settings", SettingsController, :update
    post "/auth/password", AccountController, :password
    post "/auth/email/change", AccountController, :email
    post "/auth/logout/all", AccountController, :logout_all
  end

  scope "/internal", AuthWeb do
    pipe_through [:api, :internal]
    get "/sessions/:id/users/:user_id", SessionAccessController, :show
    get "/users/:id/economy", EconomyIdentityController, :show

    post "/users/:id/password", InternalController, :password
    delete "/users/:id", InternalController, :delete
    get "/users/:id/ban", InternalController, :ban_status
    post "/users/:id/ban", InternalController, :ban
    delete "/users/:id/ban", InternalController, :unban
  end
end
