defmodule MediaWeb.Router do
  use MediaWeb, :router

  pipeline :api do
    plug :accepts, ["json"]
    plug AuraCommon.SnakeCasePlug
  end

  pipeline :auth do
    plug MediaWeb.Plugs.RequireAuth
  end

  pipeline :internal do
    plug MediaWeb.Plugs.Internal
  end

  scope "/", MediaWeb do
    get "/media/files/:id", FileController, :show
  end

  scope "/", MediaWeb do
    pipe_through :api

    get "/health", HealthController, :show
    post "/voice/webhook", VoiceController, :webhook
  end

  scope "/", MediaWeb do
    pipe_through [:api, :internal]
    get "/internal/files/:id", FileController, :internal
    get "/internal/livekit/access", LivekitAccessController, :show
  end

  scope "/", MediaWeb do
    pipe_through [:api, :auth]

    post "/media/uploads", UploadController, :create
    get "/voice/current", VoiceController, :current
    get "/voice/rooms/dm", VoiceController, :dm_rooms
    post "/voice/token", VoiceController, :token
    post "/voice/join", VoiceController, :join
    post "/voice/leave", VoiceController, :leave
    post "/voice/screen", VoiceController, :screen
    post "/voice/state", VoiceController, :state
    get "/guilds/:id/voice", VoiceController, :rooms
    get "/guilds/:id/streams", StreamController, :index
    post "/guilds/:id/streams", StreamController, :create
    get "/guilds/:id/streams/featured", StreamController, :featured
    get "/streams/live", StreamController, :live
    post "/streams", StreamController, :create_standalone
    post "/users/:id/follow", StreamController, :follow_host
    delete "/users/:id/follow", StreamController, :unfollow_host
    get "/users/:id/stream-channel", StreamController, :channel
    get "/users/:id/followers", StreamController, :followers
    get "/me/following", StreamController, :followed_channels
    get "/me/following/streams", StreamController, :following
    get "/streams/:id", StreamController, :show
    post "/streams/:id/token", StreamController, :token
    post "/streams/:id/end", StreamController, :stop
    post "/streams/:id/follow", StreamController, :follow
    delete "/streams/:id/follow", StreamController, :unfollow
  end
end
