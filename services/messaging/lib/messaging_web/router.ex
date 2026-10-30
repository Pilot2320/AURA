defmodule MessagingWeb.Router do
  use MessagingWeb, :router

  pipeline :api do
    plug :accepts, ["json"]
    plug AuraCommon.SnakeCasePlug
  end

  pipeline :auth do
    plug MessagingWeb.Plugs.RequireAuth
  end

  pipeline :internal do
    plug MessagingWeb.Plugs.Internal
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
    get "/chats/:chat_id/places", PlaceController, :index
    post "/chats/:chat_id/places", PlaceController, :create
    patch "/places/:id", PlaceController, :update
    delete "/places/:id", PlaceController, :delete
    post "/dms", DirectController, :create

    put "/channels/:id/read", ReadController, :update
    get "/me/unread", ReadController, :unread
  end

  scope "/internal", MessagingWeb do
    pipe_through [:api, :internal]

    get "/channels/:id/access/:user_id", AccessController, :channel
    post "/stream-channels", StreamChatController, :create
    get "/channels/:id/peers", AccessController, :peers
    get "/guilds/:id/members/:user_id", AccessController, :guild
    get "/guilds/:id/online", AccessController, :online
    get "/users/:id/dms", AccessController, :dms
  end
end
