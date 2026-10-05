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
  end

  scope "/", MediaWeb do
    pipe_through [:api, :auth]

    post "/media/uploads", UploadController, :create
    get "/voice/current", VoiceController, :current
    post "/voice/token", VoiceController, :token
    get "/guilds/:id/streams/featured", StreamController, :featured
  end
end
