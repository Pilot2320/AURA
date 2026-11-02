defmodule CoreWeb.Router do
  use CoreWeb, :router

  pipeline :api do
    plug :accepts, ["json"]
    plug AuraCommon.SnakeCasePlug
  end

  pipeline :auth do
    plug CoreWeb.Plugs.RequireAuth
    plug CoreWeb.Plugs.EconomyLimit
  end

  pipeline :optional_auth do
    plug CoreWeb.Plugs.OptionalAuth
  end

  pipeline :team do
    plug CoreWeb.Plugs.RequireTeam
  end

  pipeline :internal do
    plug CoreWeb.Plugs.Internal
  end

  scope "/", CoreWeb do
    pipe_through :api
    get "/health", HealthController, :show
    get "/shop/pet-resources/:id/:kind", PetProjectController, :resource
  end

  # Превью приглашения видит и гость. Если токен валидный — alreadyMember как у участника.
  scope "/", CoreWeb do
    pipe_through [:api, :optional_auth]
    get "/invites/:code", InviteController, :show
  end

  scope "/internal", CoreWeb do
    pipe_through [:api, :internal]
    get "/users/:id/friends", InternalController, :friends
    get "/users/:id", InternalController, :user
    get "/guilds/:id/members/:user_id", InternalController, :guild_member
    get "/channels/:id/access/:user_id", InternalController, :channel_access
    get "/channels/:id", InternalController, :channel
  end

  # Модерация (#41): сначала вход, затем — разработчик ли
  scope "/admin", CoreWeb do
    pipe_through [:api, :auth, :team]

    get "/users", AdminController, :find
    post "/users/:id/ban", AdminController, :ban
    delete "/users/:id/ban", AdminController, :unban
    delete "/users/:id", AdminController, :delete
    get "/actions", AdminController, :actions
  end

  scope "/", CoreWeb do
    pipe_through [:api, :auth]

    get "/users", UserController, :index
    get "/economy/wallet", EconomyController, :wallet
    get "/economy/history", EconomyController, :history
    get "/economy/referrals", EconomyController, :referrals
    post "/economy/gifts", EconomyController, :gift
    post "/economy/tasks/:id/claim", EconomyController, :claim
    post "/economy/nickname", EconomyController, :rename
    get "/shop", ShopController, :catalog
    get "/shop/inventory", ShopController, :me
    post "/shop/items/:id/buy", ShopController, :purchase
    post "/shop/cases/:id/open", ShopController, :open
    put "/shop/equipment/:category", ShopController, :equip
    patch "/shop/preferences", ShopController, :settings
    get "/shop/capabilities", ShopController, :capabilities
    get "/shop/admin", ShopController, :admin
    post "/shop/admin/batch", ShopController, :batch
    post "/shop/admin/items/:id/grant", ShopController, :grant
    put "/shop/admin/items/:id", ShopController, :save_item
    put "/shop/admin/cases/:id", ShopController, :save_case
    get "/shop/admin/audit", ShopController, :audit
    get "/shop/admin/pet-projects/:id", PetProjectController, :show
    put "/shop/admin/pet-projects/:id", PetProjectController, :save
    post "/shop/admin/pet-projects/:id/publish", PetProjectController, :publish
    get "/users/:id/appearance", ShopController, :appearance
    get "/users/me/steam/link", SteamController, :link
    get "/users/:id/steam", SteamController, :show
    put "/users/me/steam", SteamController, :update
    delete "/users/me/steam", SteamController, :delete
    get "/users/me", UserController, :me
    get "/users/by-nickname/:nickname", UserController, :by_nickname
    patch "/users/me", UserController, :update
    delete "/users/me", UserController, :delete
    get "/users/:id", UserController, :show

    get "/users/me/relationships", RelationshipController, :index
    post "/users/me/relationships", RelationshipController, :create
    put "/users/me/relationships/:user_id", RelationshipController, :accept
    delete "/users/me/relationships/:user_id", RelationshipController, :delete

    get "/guilds", GuildController, :index
    post "/guilds", GuildController, :create
    patch "/guilds/:id", GuildController, :update
    delete "/guilds/:id", GuildController, :delete
    get "/guilds/:id/members", GuildController, :members
    patch "/guilds/:id/members/me", MemberController, :update_me
    delete "/guilds/:id/members/me", MemberController, :leave
    patch "/guilds/:id/members/:user_id", MemberController, :update
    delete "/guilds/:id/members/:user_id", MemberController, :delete
    get "/guilds/:id/channels", ChannelController, :index
    post "/guilds/:id/channels", ChannelController, :create
    patch "/guilds/:id/channels/:channel_id", ChannelController, :update
    delete "/guilds/:id/channels/:channel_id", ChannelController, :delete
    get "/guilds/:id/invites", InviteController, :index
    post "/guilds/:id/invites", InviteController, :create
    post "/guilds/:id/tournaments", TournamentController, :create
    get "/guilds/:id/tournaments/upcoming", TournamentController, :upcoming
    get "/guilds/:id/streams/featured", StreamController, :featured

    delete "/invites/:code", InviteController, :delete
    post "/invites/:code/accept", InviteController, :accept

    post "/tournaments/:id/join", TournamentController, :join
    delete "/tournaments/:id", TournamentController, :cancel
    post "/tournaments/:id/finish", TournamentController, :finish
    delete "/tournaments/:id/join", TournamentController, :leave
  end
end
