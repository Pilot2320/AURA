defmodule MessagingWeb.Router do
  use MessagingWeb, :router

  pipeline :api do
    plug :accepts, ["json"]
    plug AuraCommon.SnakeCasePlug
  end

  pipeline :auth do
    plug MessagingWeb.Plugs.RequireAuth
  end

  scope "/", MessagingWeb do
    pipe_through :api
    get "/health", HealthController, :show
  end

  scope "/", MessagingWeb do
    pipe_through [:api, :auth]

    get "/channels/:id/messages", MessageController, :index
    post "/channels/:id/messages", MessageController, :create
    patch "/messages/:id", MessageController, :update
    delete "/messages/:id", MessageController, :delete
    post "/messages/:id/reactions", ReactionController, :create
    delete "/messages/:id/reactions/:key", ReactionController, :delete

    get "/dms", DirectController, :index
    post "/dms", DirectController, :create
  end
end
