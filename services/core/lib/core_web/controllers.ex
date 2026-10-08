defmodule CoreWeb.HealthController do
  use CoreWeb, :controller

  def show(conn, _), do: json(conn, %{status: "ok"})
end

defmodule CoreWeb.FallbackController do
  use CoreWeb, :controller

  def call(conn, reason), do: AuraCommon.Error.fallback(conn, reason)
end

defmodule CoreWeb.UserController do
  use CoreWeb, :controller

  action_fallback CoreWeb.FallbackController

  def index(conn, _) do
    render(conn, :index, users: Core.Accounts.list_users())
  end

  def me(conn, _) do
    profile = Core.Accounts.ensure_from_claims(conn.assigns.claims)
    render(conn, :show, profile: profile)
  end

  def update(conn, params) do
    with {:ok, profile} <- Core.Accounts.update_me(conn.assigns.current_user_id, params) do
      render(conn, :show, profile: profile)
    end
  end
end

defmodule CoreWeb.GuildController do
  use CoreWeb, :controller

  action_fallback CoreWeb.FallbackController

  def index(conn, _) do
    render(conn, :index, guilds: Core.Guilds.list(conn.assigns.current_user_id))
  end

  def create(conn, params) do
    with {:ok, row} <- Core.Guilds.create(conn.assigns.current_user_id, params) do
      conn |> put_status(201) |> render(:show, guild: row)
    end
  end

  def members(conn, %{"id" => id}) do
    with {:ok, rows} <- Core.Guilds.members(id, conn.assigns.current_user_id) do
      json(
        conn,
        Enum.map(rows, fn {profile, role} ->
          CoreWeb.UserJSON.member(%{profile: profile, role: role})
        end)
      )
    end
  end
end

defmodule CoreWeb.ChannelController do
  use CoreWeb, :controller

  action_fallback CoreWeb.FallbackController

  def index(conn, %{"id" => guild_id}) do
    with {:ok, channels} <- Core.Channels.list(guild_id, conn.assigns.current_user_id) do
      render(conn, :index, channels: channels)
    end
  end

  def create(conn, %{"id" => guild_id} = params) do
    with {:ok, channel} <- Core.Channels.create(guild_id, conn.assigns.current_user_id, params) do
      conn |> put_status(201) |> render(:show, channel: channel)
    end
  end
end

defmodule CoreWeb.InviteController do
  use CoreWeb, :controller

  action_fallback CoreWeb.FallbackController

  def create(conn, %{"id" => guild_id}) do
    with {:ok, invite} <- Core.Invites.create(guild_id, conn.assigns.current_user_id) do
      conn
      |> put_status(201)
      |> json(%{code: invite.code, url: "/invite/" <> invite.code})
    end
  end

  def show(conn, %{"code" => code}) do
    _ = conn.assigns.current_user_id

    with {:ok, preview} <-
           Core.Invites.preview(code, conn.assigns.current_user_id) do
      json(conn, %{
        code: code,
        guild:
          CoreWeb.GuildJSON.data(%{
            guild: preview.guild,
            members_total: 0,
            default_channel_id: nil
          }),
        inviter: nil,
        online: preview.online,
        channels: preview.channels,
        membersOnline: preview.members_online,
        alreadyMember: preview.already_member
      })
    end
  end

  def accept(conn, %{"code" => code}) do
    with {:ok, row} <- Core.Invites.accept(code, conn.assigns.current_user_id) do
      json(conn, CoreWeb.GuildJSON.data(row))
    end
  end
end

defmodule CoreWeb.RelationshipController do
  use CoreWeb, :controller

  action_fallback CoreWeb.FallbackController

  def index(conn, _) do
    render(conn, :index, relationships: Core.Relationships.list(conn.assigns.current_user_id))
  end

  def create(conn, params) do
    case Core.Relationships.request(conn.assigns.current_user_id, params["nickname"]) do
      {:ok, rel} ->
        conn |> put_status(201) |> render(:show, relationship: rel)

      {:error, :not_found} ->
        AuraCommon.Error.send(conn, 404, "not_found", "Игрок с таким ником не найден")

      other ->
        CoreWeb.FallbackController.call(conn, other)
    end
  end

  def accept(conn, %{"user_id" => other}) do
    with {:ok, rel} <- Core.Relationships.accept(conn.assigns.current_user_id, other) do
      render(conn, :show, relationship: rel)
    end
  end

  def delete(conn, %{"user_id" => other}) do
    with :ok <- Core.Relationships.remove(conn.assigns.current_user_id, other) do
      send_resp(conn, 204, "")
    end
  end
end

defmodule CoreWeb.TournamentController do
  use CoreWeb, :controller

  @moduledoc """
  Турниры в этот заход не делаем. Эндпоинт есть, чтобы плитка на фронте получала null, а не 404.
  """

  def upcoming(conn, %{"id" => _guild_id}) do
    json(conn, nil)
  end
end

defmodule CoreWeb.StreamController do
  use CoreWeb, :controller

  @moduledoc """
  Заготовка плитки стрима. Боевой эфир живёт в media и LiveKit;
  отсюда null, чтобы фронт через общий прокси /api не получал 404.
  """

  def featured(conn, %{"id" => _guild_id}), do: json(conn, nil)
end
