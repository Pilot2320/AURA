defmodule AuthWeb.Router do
  use AuthWeb, :router

  pipeline :api do
    plug :accepts, ["json"]
    plug :fetch_cookies
    plug AuraCommon.SnakeCasePlug
  end

  scope "/", AuthWeb do
    pipe_through :api

    get "/health", HealthController, :show
    post "/auth/register", SessionController, :register
    post "/auth/login", SessionController, :login
    post "/auth/refresh", SessionController, :refresh
    post "/auth/logout", SessionController, :logout
    get "/auth/.well-known/jwks.json", SessionController, :jwks
  end
end
