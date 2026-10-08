defmodule CoreWeb.Router do
  use CoreWeb, :router

  pipeline :api do
    plug :accepts, ["json"]
    plug AuraCommon.SnakeCasePlug
  end

  pipeline :auth do
    plug CoreWeb.Plugs.RequireAuth
  end

  scope "/", CoreWeb do
    pipe_through :api
    get "/health", HealthController, :show
  end

  scope "/", CoreWeb do
    pipe_through [:api, :auth]

    get "/users", UserController, :index
    get "/users/me", UserController, :me
    patch "/users/me", UserController, :update

    get "/users/me/relationships", RelationshipController, :index
    post "/users/me/relationships", RelationshipController, :create
    put "/users/me/relationships/:user_id", RelationshipController, :accept
    delete "/users/me/relationships/:user_id", RelationshipController, :delete

    get "/guilds", GuildController, :index
    post "/guilds", GuildController, :create
    get "/guilds/:id/members", GuildController, :members
    get "/guilds/:id/channels", ChannelController, :index
    post "/guilds/:id/channels", ChannelController, :create
    post "/guilds/:id/invites", InviteController, :create
    get "/guilds/:id/tournaments/upcoming", TournamentController, :upcoming
    get "/guilds/:id/streams/featured", StreamController, :featured

    get "/invites/:code", InviteController, :show
    post "/invites/:code/accept", InviteController, :accept
  end
end
