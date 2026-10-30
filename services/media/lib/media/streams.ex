defmodule Media.Streams.Stream do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: true}
  schema "streams" do
    field :guild_id, :binary_id
    field :host_id, :binary_id
    field :chat_channel_id, :binary_id
    field :title, :string
    field :category, :string
    field :status, :string, default: "idle"
    field :livekit_room, :string
    field :viewer_count, :integer, default: 0
    field :started_at, :utc_datetime_usec
    field :ended_at, :utc_datetime_usec
    timestamps(type: :utc_datetime_usec)
  end
end

defmodule Media.Streams.Follow do
  use Ecto.Schema

  @primary_key false
  schema "stream_follows" do
    field :host_id, :binary_id, primary_key: true
    field :follower_id, :binary_id, primary_key: true
    timestamps(type: :utc_datetime_usec, updated_at: false)
  end
end

defmodule Media.Streams do
  import Ecto.Query
  alias Media.Repo
  alias Media.Streams.{Follow, Stream}

  def featured(guild_id) do
    case live_in_guild(guild_id) do
      nil -> nil
      stream -> present(stream, nil)
    end
  end

  def list_guild(guild_id) do
    from(s in Stream,
      where: s.guild_id == ^guild_id and s.status == "live",
      order_by: [desc: s.started_at]
    )
    |> Repo.all()
    |> Enum.map(&present(&1, nil))
  end

  def list_live do
    from(s in Stream, where: s.status == "live", order_by: [desc: s.started_at])
    |> Repo.all()
    |> Enum.map(&present(&1, nil))
  end

  def following(user_id) do
    host_ids = from(f in Follow, where: f.follower_id == ^user_id, select: f.host_id)

    from(s in Stream,
      where: s.status == "live" and s.host_id in subquery(host_ids),
      order_by: [desc: s.started_at]
    )
    |> Repo.all()
    |> Enum.map(&present(&1, user_id))
  end

  def show(id, viewer_id) do
    case Repo.get(Stream, id) do
      nil -> {:error, :not_found}
      stream -> {:ok, present(stream, viewer_id)}
    end
  end

  def start(user_id, nickname, guild_id, params) do
    title = params |> Map.get("title", "") |> to_string() |> String.trim()

    cond do
      title == "" ->
        {:error, title_error()}

      true ->
        id = Ecto.UUID.generate()

        with :ok <- check_guild(user_id, guild_id),
             {:ok, chat_id} <- Media.StreamChat.ensure(id, user_id),
             {:ok, token} <- Media.LiveKit.Token.host(user_id, nickname, id, params["session_id"]) do
          now = DateTime.utc_now() |> DateTime.truncate(:microsecond)

          {:ok, stream} =
            Repo.transaction(fn ->
              Ecto.Adapters.SQL.query!(
                Repo,
                "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
                [user_id]
              )

              end_host_live(user_id)

              %Stream{}
              |> Ecto.Changeset.change(%{
                id: id,
                guild_id: guild_id,
                host_id: user_id,
                chat_channel_id: chat_id,
                title: String.slice(title, 0, 120),
                category: blank(params["category"]),
                status: "live",
                viewer_count: 0,
                started_at: now,
                livekit_room: Media.LiveKit.room_stream(id)
              })
              |> Repo.insert!()
            end)

          payload = present(stream, user_id)
          publish(payload)

          followers =
            from(f in Follow, where: f.host_id == ^user_id, select: f.follower_id) |> Repo.all()

          Media.Events.publish("stream.live", %{userIds: followers, stream: present(stream, nil)})
          {:ok, %{stream: payload, token: token, url: Media.LiveKit.public_url()}}
        end
    end
  end

  def stop(user_id, id) do
    case Repo.get(Stream, id) do
      nil ->
        {:error, :not_found}

      %Stream{host_id: host} when host != user_id ->
        {:error, :forbidden}

      %Stream{status: "ended"} = stream ->
        {:ok, present(stream, user_id)}

      stream ->
        now = DateTime.utc_now() |> DateTime.truncate(:microsecond)

        stream =
          stream
          |> Ecto.Changeset.change(%{status: "ended", ended_at: now, viewer_count: 0})
          |> Repo.update!()

        payload = present(stream, user_id)
        publish(payload)
        {:ok, payload}
    end
  end

  def viewer_token(user_id, nickname, id, sid \\ nil) do
    case Repo.get(Stream, id) do
      %Stream{status: "live"} = stream ->
        with {:ok, token} <- Media.LiveKit.Token.viewer(user_id, nickname, stream.id, sid) do
          {:ok,
           %{stream: present(stream, user_id), token: token, url: Media.LiveKit.public_url()}}
        end

      %Stream{} ->
        {:error, ended_error()}

      nil ->
        {:error, :not_found}
    end
  end

  def follow(follower_id, stream_id) do
    case Repo.get(Stream, stream_id) do
      nil ->
        {:error, :not_found}

      %Stream{host_id: host} when host == follower_id ->
        {:error, follow_self()}

      %Stream{host_id: host} ->
        %Follow{}
        |> Ecto.Changeset.change(%{
          host_id: host,
          follower_id: follower_id,
          inserted_at: DateTime.utc_now() |> DateTime.truncate(:microsecond)
        })
        |> Repo.insert(on_conflict: :nothing, conflict_target: [:host_id, :follower_id])

        {:ok, %{hostId: host, following: true, followerCount: follower_count(host)}}
    end
  end

  def unfollow(follower_id, stream_id) do
    case Repo.get(Stream, stream_id) do
      nil ->
        {:error, :not_found}

      %Stream{host_id: host} ->
        from(f in Follow, where: f.host_id == ^host and f.follower_id == ^follower_id)
        |> Repo.delete_all()

        {:ok, %{hostId: host, following: false, followerCount: follower_count(host)}}
    end
  end

  def webhook(stream_id, event, identity)
      when event in ["participant_joined", "PARTICIPANT_JOINED"] and is_binary(identity) do
    case Repo.get(Stream, stream_id) do
      %Stream{status: "live", host_id: host} = stream when identity != host ->
        bump(stream, 1)

      _ ->
        :ok
    end
  end

  def webhook(stream_id, event, identity)
      when event in ["participant_left", "PARTICIPANT_LEFT"] and is_binary(identity) do
    case Repo.get(Stream, stream_id) do
      %Stream{status: "live", host_id: host} = stream when identity == host ->
        stop(host, stream.id)

      %Stream{status: "live", host_id: host} = stream when identity != host ->
        bump(stream, -1)

      _ ->
        :ok
    end
  end

  def webhook(_, _, _), do: :ok

  defp bump(stream, delta) do
    next = max(0, stream.viewer_count + delta)
    stream = stream |> Ecto.Changeset.change(%{viewer_count: next}) |> Repo.update!()
    publish(present(stream, nil))
  end

  defp live_in_guild(guild_id) do
    from(s in Stream,
      where: s.guild_id == ^guild_id and s.status == "live",
      order_by: [desc: s.started_at],
      limit: 1
    )
    |> Repo.one()
  end

  defp end_host_live(user_id) do
    now = DateTime.utc_now() |> DateTime.truncate(:microsecond)

    lives =
      from(s in Stream, where: s.host_id == ^user_id and s.status == "live")
      |> Repo.all()

    from(s in Stream, where: s.host_id == ^user_id and s.status == "live")
    |> Repo.update_all(set: [status: "ended", ended_at: now, viewer_count: 0])

    Enum.each(lives, fn stream ->
      publish(present(%{stream | status: "ended", ended_at: now, viewer_count: 0}, nil))
    end)
  end

  defp present(%Stream{} = stream, viewer_id) do
    %{
      id: stream.id,
      hostId: stream.host_id,
      guildId: stream.guild_id,
      title: stream.title,
      category: stream.category,
      status: stream.status,
      viewers: stream.viewer_count,
      chatChannelId: stream.chat_channel_id,
      chatOpen: stream.chat_channel_id == stream.id,
      room: stream.livekit_room,
      startedAt: stream.started_at,
      followerCount: follower_count(stream.host_id),
      following: following?(viewer_id, stream.host_id)
    }
    |> Enum.reject(fn {k, v} -> is_nil(v) and k != :guildId end)
    |> Map.new()
  end

  defp follower_count(host_id) do
    from(f in Follow, where: f.host_id == ^host_id, select: count(f.host_id)) |> Repo.one() || 0
  end

  defp following?(nil, _host), do: false

  defp following?(user_id, host_id) do
    Repo.get_by(Follow, host_id: host_id, follower_id: user_id) != nil
  end

  defp publish(stream) do
    Media.Events.publish("stream.changed", %{"guildId" => stream.guildId, "stream" => stream})
  end

  defp check_guild(_, nil), do: :ok
  defp check_guild(user_id, guild_id), do: Media.Channels.check_member(user_id, guild_id)

  def channel(host, viewer) do
    live =
      Repo.one(
        from s in Stream,
          where: s.host_id == ^host and s.status == "live",
          order_by: [desc: s.started_at],
          limit: 1
      )

    last = Repo.one(from s in Stream, where: s.host_id == ^host, select: max(s.started_at))

    %{
      userId: host,
      followerCount: follower_count(host),
      following: following?(viewer, host),
      live: live && present(live, viewer),
      lastLiveAt: last
    }
  end

  def followed_channels(user) do
    from(f in Follow, where: f.follower_id == ^user, order_by: [desc: f.inserted_at])
    |> Repo.all()
    |> Enum.map(&channel(&1.host_id, user))
  end

  def followers(host) do
    from(f in Follow, where: f.host_id == ^host, order_by: [desc: f.inserted_at])
    |> Repo.all()
    |> Enum.map(&%{userId: &1.follower_id, since: &1.inserted_at})
  end

  def follow_host(user, host) when user == host, do: {:error, follow_self()}

  def follow_host(user, host) do
    with :ok <- Media.Users.check(host) do
      %Follow{}
      |> Ecto.Changeset.change(%{host_id: host, follower_id: user})
      |> Repo.insert(on_conflict: :nothing, conflict_target: [:host_id, :follower_id])

      {:ok, %{hostId: host, following: true, followerCount: follower_count(host)}}
    end
  end

  def unfollow_host(user, host) do
    with :ok <- Media.Users.check(host) do
      from(f in Follow, where: f.host_id == ^host and f.follower_id == ^user) |> Repo.delete_all()
      {:ok, %{hostId: host, following: false, followerCount: follower_count(host)}}
    end
  end

  defp blank(nil), do: nil
  defp blank(""), do: nil
  defp blank(value), do: value

  defp title_error do
    %Stream{}
    |> Ecto.Changeset.change(%{})
    |> Ecto.Changeset.add_error(:title, "Напишите название эфира")
  end

  defp ended_error do
    %Stream{}
    |> Ecto.Changeset.change(%{})
    |> Ecto.Changeset.add_error(:status, "Эфир уже закончился")
  end

  defp follow_self do
    %Follow{}
    |> Ecto.Changeset.change(%{})
    |> Ecto.Changeset.add_error(:host_id, "Нельзя подписаться на себя")
  end
end
