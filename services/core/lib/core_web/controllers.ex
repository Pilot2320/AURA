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

  # Только знакомые игроки (#41), а не все игроки платформы
  def index(conn, _) do
    render(conn, :index, users: Core.Accounts.related_users(conn.assigns.current_user_id))
  end

  def show(conn, %{"id" => id}) do
    with {:ok, profile} <- Core.Accounts.get_user(id) do
      if id != conn.assigns.current_user_id,
        do: Core.Economy.activity(conn.assigns.current_user_id, "visit", id)

      render(conn, :show, profile: profile)
    end
  end

  def by_nickname(conn, %{"nickname" => nickname}) do
    with {:ok, profile} <- Core.Accounts.find_by_nickname(nickname) do
      render(conn, :show, profile: profile)
    end
  end

  def me(conn, _) do
    case Core.Accounts.ensure_from_claims(conn.assigns.claims) do
      nil ->
        AuraCommon.Error.send(conn, 401, "unauthorized", "Нужно войти заново")

      profile ->
        Core.Economy.wallet(profile.id)
        render(conn, :show, profile: profile)
    end
  end

  def update(conn, params) do
    with {:ok, profile} <- Core.Accounts.update_me(conn.assigns.current_user_id, params) do
      Core.Economy.activity(profile.id, "profile", Date.to_iso8601(Core.Economy.day()))
      render(conn, :show, profile: profile)
    end
  end

  def delete(conn, %{"password" => password}) do
    with :ok <- Core.Accounts.delete_me(conn.assigns.current_user_id, password) do
      send_resp(conn, 204, "")
    end
  end

  def delete(conn, _) do
    AuraCommon.Error.send(conn, 422, "validation_failed", "Проверьте поля", %{
      password: ["Обязательное поле"]
    })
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

  def update(conn, %{"id" => id} = params) do
    with {:ok, row} <- Core.Guilds.update(id, conn.assigns.current_user_id, params) do
      json(conn, CoreWeb.GuildJSON.data(row))
    end
  end

  def delete(conn, %{"id" => id}) do
    with :ok <- Core.Guilds.delete(id, conn.assigns.current_user_id) do
      send_resp(conn, 204, "")
    end
  end

  def members(conn, %{"id" => id}) do
    with {:ok, rows} <- Core.Guilds.members(id, conn.assigns.current_user_id) do
      json(conn, Enum.map(rows, &CoreWeb.UserJSON.member/1))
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

  def update(conn, %{"id" => guild_id, "channel_id" => channel_id} = params) do
    with {:ok, channel} <-
           Core.Channels.update(guild_id, channel_id, conn.assigns.current_user_id, params) do
      render(conn, :show, channel: channel)
    end
  end

  def delete(conn, %{"id" => guild_id, "channel_id" => channel_id}) do
    with :ok <- Core.Channels.delete(guild_id, channel_id, conn.assigns.current_user_id) do
      send_resp(conn, 204, "")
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
      |> json(invite_json(invite))
    end
  end

  def index(conn, %{"id" => guild_id}) do
    with {:ok, invites} <- Core.Invites.list(guild_id, conn.assigns.current_user_id) do
      json(conn, Enum.map(invites, &invite_json/1))
    end
  end

  def show(conn, %{"code" => code}) do
    with {:ok, preview} <- Core.Invites.preview(code, conn.assigns[:current_user_id]) do
      json(conn, %{
        code: code,
        guild: CoreWeb.GuildJSON.data(preview.guild),
        inviter: preview.inviter && CoreWeb.UserJSON.brief(preview.inviter),
        online: Enum.map(preview.online, &CoreWeb.UserJSON.brief/1),
        channels: preview.channels,
        alreadyMember: preview.already_member
      })
    end
  end

  def delete(conn, %{"code" => code}) do
    with :ok <- Core.Invites.revoke(code, conn.assigns.current_user_id) do
      send_resp(conn, 204, "")
    end
  end

  def accept(conn, %{"code" => code}) do
    with {:ok, row} <- Core.Invites.accept(code, conn.assigns.current_user_id) do
      json(conn, CoreWeb.GuildJSON.data(row))
    end
  end

  defp invite_json(invite) do
    %{
      code: invite.code,
      url: "/invite/" <> invite.code,
      createdAt: invite.inserted_at,
      inviterId: invite.created_by,
      uses: invite.uses || 0
    }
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

  action_fallback CoreWeb.FallbackController

  def cancel(conn, %{"id" => id}) do
    with {:ok, _} <- Core.Tournaments.cancel(id, conn.assigns.current_user_id),
         do: send_resp(conn, 204, "")
  end

  def finish(conn, %{"id" => id} = params) do
    with {:ok, tournament} <- Core.Tournaments.finish(id, conn.assigns.current_user_id, params),
         do: json(conn, tournament)
  end

  def create(conn, %{"id" => guild_id} = params) do
    with {:ok, tournament} <-
           Core.Tournaments.create(
             guild_id,
             conn.assigns.current_user_id,
             Map.drop(params, ["id"]),
             List.first(get_req_header(conn, "idempotency-key"))
           ) do
      conn |> put_status(201) |> json(tournament)
    end
  end

  def upcoming(conn, %{"id" => guild_id}) do
    with {:ok, tournament} <- Core.Tournaments.upcoming(guild_id, conn.assigns.current_user_id) do
      json(conn, tournament)
    end
  end

  def join(conn, %{"id" => id}) do
    with {:ok, tournament} <- Core.Tournaments.join(id, conn.assigns.current_user_id) do
      json(conn, tournament)
    end
  end

  def leave(conn, %{"id" => id}) do
    with {:ok, tournament} <- Core.Tournaments.leave(id, conn.assigns.current_user_id) do
      json(conn, tournament)
    end
  end
end

defmodule CoreWeb.MemberController do
  use CoreWeb, :controller

  action_fallback CoreWeb.FallbackController

  def update_me(conn, %{"id" => guild_id} = params) do
    with {:ok, row} <-
           Core.Guilds.set_nickname(
             guild_id,
             conn.assigns.current_user_id,
             params["guild_nickname"]
           ) do
      json(conn, CoreWeb.UserJSON.member(row))
    end
  end

  def leave(conn, %{"id" => guild_id}) do
    with :ok <- Core.Guilds.leave(guild_id, conn.assigns.current_user_id) do
      send_resp(conn, 204, "")
    end
  end

  def update(conn, %{"id" => guild_id, "user_id" => user_id, "role" => role}) do
    with {:ok, row} <- Core.Guilds.set_role(guild_id, conn.assigns.current_user_id, user_id, role) do
      json(conn, CoreWeb.UserJSON.member(row))
    end
  end

  def update(conn, _) do
    AuraCommon.Error.send(conn, 422, "validation_failed", "Проверьте поля", %{
      role: ["officer, member или captain"]
    })
  end

  def delete(conn, %{"id" => guild_id, "user_id" => user_id}) do
    with :ok <- Core.Guilds.remove_member(guild_id, conn.assigns.current_user_id, user_id) do
      send_resp(conn, 204, "")
    end
  end
end

defmodule CoreWeb.InternalController do
  use CoreWeb, :controller
  alias Core.Repo

  def user(conn, %{"id" => id}) do
    case Core.Accounts.get_user(id) do
      {:ok, profile} -> json(conn, %{id: profile.id})
      {:error, _} -> AuraCommon.Error.send(conn, 404, "not_found", "Игрок не найден")
    end
  end

  def friends(conn, %{"id" => user_id}) do
    json(conn, %{friendIds: Core.Relationships.friend_ids(user_id)})
  end

  def guild_member(conn, %{"id" => guild_id, "user_id" => user_id}) do
    case Repo.get_by(Core.Guilds.Membership, guild_id: guild_id, user_id: user_id) do
      nil ->
        AuraCommon.Error.send(conn, 404, "not_found", "Не состоит в клане")

      membership ->
        json(conn, %{
          guildId: membership.guild_id,
          userId: membership.user_id,
          role: membership.role,
          guildNickname: membership.guild_nickname
        })
    end
  end

  def channel_access(conn, %{"id" => channel_id, "user_id" => user_id}) do
    case Repo.get(Core.Channels.Channel, channel_id) do
      nil ->
        AuraCommon.Error.send(conn, 404, "not_found", "Канал не найден")

      channel ->
        case Repo.get_by(Core.Guilds.Membership, guild_id: channel.guild_id, user_id: user_id) do
          nil ->
            AuraCommon.Error.send(conn, 403, "forbidden", "Нет доступа к каналу")

          membership ->
            json(conn, %{
              guildId: channel.guild_id,
              kind: channel.kind,
              role: membership.role
            })
        end
    end
  end

  def channel(conn, %{"id" => channel_id}) do
    case Repo.get(Core.Channels.Channel, channel_id) do
      nil ->
        AuraCommon.Error.send(conn, 404, "not_found", "Канал не найден")

      channel ->
        json(conn, %{
          id: channel.id,
          guildId: channel.guild_id,
          name: channel.name,
          kind: channel.kind
        })
    end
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

defmodule CoreWeb.AdminController do
  use CoreWeb, :controller

  alias CoreWeb.UserJSON

  action_fallback CoreWeb.FallbackController

  def find(conn, %{"nickname" => nickname}) do
    with {:ok, profile, ban} <- Core.Admin.find(nickname), do: json(conn, player(profile, ban))
  end

  def find(_conn, _), do: {:error, :not_found}

  def ban(conn, %{"id" => id} = params) do
    params = Map.put_new(params, "until", nil)

    with {:ok, profile, ban} <- Core.Admin.ban(me(conn), id, params),
         do: json(conn, player(profile, ban))
  end

  def unban(conn, %{"id" => id}) do
    with {:ok, profile, ban} <- Core.Admin.unban(me(conn), id),
         do: json(conn, player(profile, ban))
  end

  def delete(conn, %{"id" => id} = params) do
    with :ok <- Core.Admin.delete(me(conn), id, params["reason"]), do: send_resp(conn, 204, "")
  end

  def actions(conn, _) do
    json(
      conn,
      for {a, actor} <- Core.Admin.actions() do
        %{
          id: a.id,
          action: a.action,
          actor: %{id: a.actor_id, nickname: actor},
          target: %{id: a.target_id, nickname: a.target_nickname},
          reason: a.reason,
          until: a.until && DateTime.to_iso8601(a.until),
          at: DateTime.to_iso8601(a.inserted_at)
        }
      end
    )
  end

  defp me(conn), do: conn.assigns.current_user_id

  defp player(profile, ban) do
    UserJSON.data(profile, %{
      banned: ban["banned"] == true,
      bannedUntil: ban["bannedUntil"],
      banReason: ban["reason"]
    })
  end
end
