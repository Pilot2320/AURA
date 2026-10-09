defmodule DesktopWeb.Router do
  use DesktopWeb, :router

  pipeline :api do
    plug :accepts, ["json"]
  end

  scope "/", DesktopWeb do
    pipe_through :api

    get "/health", UpdateController, :health
    get "/desktop/downloads", UpdateController, :downloads
    get "/desktop/updates/current", UpdateController, :current
    get "/desktop/updates/feed", UpdateController, :feed
    get "/desktop/updates/files/:name", UpdateController, :file
  end
end
