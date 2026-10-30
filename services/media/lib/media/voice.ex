defmodule Media.Voice.Participant do
  use Ecto.Schema

  @primary_key {:user_id, :binary_id, autogenerate: false}
  schema "voice_participants" do
    field :channel_id, :binary_id
    field :guild_id, :binary_id
    field :channel_name, :string, default: ""
    field :nickname, :string, default: ""
    field :muted, :boolean, default: false
    field :deafened, :boolean, default: false
    field :sharing_screen, :boolean, default: false
    field :joined_at, :utc_datetime_usec
  end
end

defmodule Media.Voice do
  import Ecto.Query
  alias Media.Repo
  alias Media.Voice.Participant

  def current(user_id) do
    case Repo.get(Participant, user_id) do
      nil -> nil
      row -> session(row)
    end
  end

  def join(user_id, nickname, channel_id, params) do
    with {:ok, access} <- Media.Channels.authorize(user_id, channel_id),
         :ok <- voice_kind(access),
         {:ok, token} <-
           Media.LiveKit.Token.voice(user_id, nickname, channel_id, params["session_id"]) do
      now = DateTime.utc_now() |> DateTime.truncate(:microsecond)
      previous = Repo.get(Participant, user_id)
      before_prev = if previous, do: participant_ids(previous.channel_id), else: []
      before_here = participant_ids(channel_id)
      guild_id = access.guild_id
      name = blank(params["channel_name"]) || "голос"

      row = %Participant{user_id: user_id}

      changeset =
        Ecto.Changeset.change(row, %{
          channel_id: channel_id,
          guild_id: guild_id,
          channel_name: name,
          nickname: nickname || "",
          muted: false,
          deafened: false,
          sharing_screen: false,
          joined_at: now
        })

      Repo.insert!(changeset,
        on_conflict:
          {:replace,
           [
             :channel_id,
             :guild_id,
             :channel_name,
             :nickname,
             :muted,
             :deafened,
             :sharing_screen,
             :joined_at
           ]},
        conflict_target: [:user_id]
      )

      saved = Repo.get!(Participant, user_id)

      if previous && previous.channel_id != saved.channel_id do
        publish(previous.guild_id, previous.channel_id)
        signal(previous.guild_id, previous.channel_id, before_prev)
      end

      publish(saved.guild_id, saved.channel_id)
      signal(saved.guild_id, saved.channel_id, before_here)
      {:ok, %{session: session(saved), token: token, url: Media.LiveKit.public_url()}}
    end
  end

  def leave(user_id) do
    case Repo.get(Participant, user_id) do
      nil ->
        :ok

      row ->
        before = participant_ids(row.channel_id)
        Repo.delete!(row)
        publish(row.guild_id, row.channel_id)
        signal(row.guild_id, row.channel_id, before)
        :ok
    end
  end

  def screen(user_id, active) when is_boolean(active) do
    case Repo.get(Participant, user_id) do
      nil ->
        {:error, :not_found}

      row ->
        row = row |> Ecto.Changeset.change(%{sharing_screen: active}) |> Repo.update!()
        publish(row.guild_id, row.channel_id)
        {:ok, session(row)}
    end
  end

  def screen(_user_id, _), do: {:error, flag_error("active")}

  def set_state(user_id, params) when is_map(params) do
    case Repo.get(Participant, user_id) do
      nil ->
        {:error, :not_found}

      row ->
        with {:ok, muted} <- flag(params, "muted", row.muted),
             {:ok, deafened} <- flag(params, "deafened", row.deafened) do
          row =
            row
            |> Ecto.Changeset.change(%{muted: muted, deafened: deafened})
            |> Repo.update!()

          publish(row.guild_id, row.channel_id)
          {:ok, session(row)}
        end
    end
  end

  def dm_rooms(user_id) do
    channel_ids =
      case Media.Channels.dm_channel_ids(user_id) do
        :local ->
          from(p in Participant,
            where: is_nil(p.guild_id) and p.user_id == ^user_id,
            select: p.channel_id
          )
          |> Repo.all()

        ids when is_list(ids) ->
          ids
      end

    from(p in Participant, where: p.channel_id in ^channel_ids, order_by: [asc: p.joined_at])
    |> Repo.all()
    |> Enum.group_by(& &1.channel_id)
    |> Enum.map(fn {channel_id, people} -> room(channel_id, people) end)
  end

  def rooms(guild_id) do
    from(p in Participant, where: p.guild_id == ^guild_id, order_by: [asc: p.joined_at])
    |> Repo.all()
    |> Enum.group_by(& &1.channel_id)
    |> Enum.map(fn {channel_id, people} -> room(channel_id, people) end)
  end

  def webhook(channel_id, event, identity, _source)
      when event in ["participant_left", "PARTICIPANT_LEFT"] and is_binary(identity) do
    case Repo.get(Participant, identity) do
      %Participant{channel_id: ^channel_id} = row ->
        before = participant_ids(channel_id)
        Repo.delete!(row)
        publish(row.guild_id, channel_id)
        signal(row.guild_id, channel_id, before)

      _ ->
        :ok
    end
  end

  def webhook(channel_id, event, identity, source)
      when event in [
             "track_published",
             "track_unpublished",
             "TRACK_PUBLISHED",
             "TRACK_UNPUBLISHED"
           ] and
             is_binary(identity) do
    sharing = String.downcase(event) == "track_published" and screen_source?(source)

    case Repo.get(Participant, identity) do
      %Participant{channel_id: ^channel_id} = row ->
        row =
          if screen_source?(source) do
            row |> Ecto.Changeset.change(%{sharing_screen: sharing}) |> Repo.update!()
          else
            row
          end

        publish(row.guild_id, channel_id)

      _ ->
        :ok
    end
  end

  def webhook(_, _, _, _), do: :ok

  defp voice_kind(%{kind: kind}) when kind in ["voice", "dm", nil], do: :ok

  defp voice_kind(_) do
    {:error,
     %Participant{}
     |> Ecto.Changeset.change(%{})
     |> Ecto.Changeset.add_error(:channel_id, "Созвон доступен в голосовом канале")}
  end

  defp session(%Participant{} = row) do
    people = from(p in Participant, where: p.channel_id == ^row.channel_id) |> Repo.all()

    room(row.channel_id, people)
    |> Map.merge(%{
      guildId: row.guild_id,
      channelName: row.channel_name,
      speakingIds: [],
      pingMs: 0
    })
  end

  defp room(channel_id, people) do
    streamer = Enum.find(people, & &1.sharing_screen)

    %{
      channelId: channel_id,
      participantIds: Enum.map(people, & &1.user_id),
      mutedIds: people |> Enum.filter(& &1.muted) |> Enum.map(& &1.user_id),
      deafenedIds: people |> Enum.filter(& &1.deafened) |> Enum.map(& &1.user_id),
      streamerId: streamer && streamer.user_id
    }
    |> drop_nil(:streamerId)
  end

  defp participant_ids(channel_id) do
    from(p in Participant, where: p.channel_id == ^channel_id, select: p.user_id) |> Repo.all()
  end

  defp signal(guild_id, channel_id, before_ids) do
    after_ids = participant_ids(channel_id)
    peers = if is_nil(guild_id), do: Media.Channels.peers(channel_id), else: []
    Media.Calls.plan(peers, before_ids, after_ids, channel_id, guild_id) |> Media.Calls.publish()
  end

  defp publish(nil, _channel_id), do: :ok

  defp publish(guild_id, channel_id) do
    people = from(p in Participant, where: p.channel_id == ^channel_id) |> Repo.all()

    Media.Events.publish("voice.changed", %{
      "guildId" => guild_id,
      "room" => Map.put(room(channel_id, people), :guildId, guild_id)
    })
  end

  defp screen_source?(source)
       when source in ["SCREEN_SHARE", "screen_share", "SCREEN_SHARE_AUDIO"],
       do: true

  defp screen_source?(_), do: false

  defp flag(params, key, current) do
    case Map.fetch(params, key) do
      :error -> {:ok, current}
      {:ok, value} when is_boolean(value) -> {:ok, value}
      _ -> {:error, flag_error(key)}
    end
  end

  defp flag_error(key) do
    %Participant{}
    |> Ecto.Changeset.change(%{})
    |> Ecto.Changeset.add_error(String.to_atom(key), "Ожидается true или false")
  end

  defp blank(nil), do: nil
  defp blank(""), do: nil
  defp blank(value), do: value

  defp drop_nil(map, key) do
    if is_nil(map[key]), do: Map.delete(map, key), else: map
  end
end
