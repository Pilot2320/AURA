defmodule Messaging.Chat do
  import Ecto.Query
  alias Messaging.Chat.{DirectChannel, Message, Reaction, ReadState}
  alias Messaging.Directory.{GuildMember, User}
  alias Messaging.Directory.Channel
  alias Messaging.Repo

  @keys ~w(fire thumbs-up gg heart)
  @max_text_bytes 16_000

  def list_messages(channel_id, user_id, params) do
    if Messaging.Membership.can_read?(user_id, channel_id) do
      limit =
        case Integer.parse(to_string(params["limit"] || "50")) do
          {n, _} -> n |> min(100) |> max(1)
          :error -> 50
        end

      query =
        from m in Message,
          where: m.channel_id == ^channel_id and is_nil(m.deleted_at),
          order_by: [desc: m.inserted_at],
          limit: ^limit

      query =
        case Map.get(params, "before") do
          nil ->
            query

          id ->
            case Repo.get(Message, id) do
              nil -> query
              before -> where(query, [m], m.inserted_at < ^before.inserted_at)
            end
        end

      messages = query |> Repo.all() |> Enum.reverse() |> attach_replies()
      maybe_mark_page(channel_id, user_id, params, messages)
      {:ok, messages, reaction_map(Enum.map(messages, & &1.id), user_id)}
    else
      {:error, :forbidden}
    end
  end

  def create_message(channel_id, author_id, params) do
    text = Map.get(params, "text", "")
    attachments = Map.get(params, "attachments", [])

    cond do
      not is_binary(text) or byte_size(text) > @max_text_bytes ->
        {:error, text_error()}

      not is_list(attachments) or length(attachments) > 10 or
          not Enum.all?(attachments, &is_map/1) ->
        {:error, attachment_error()}

      true ->
        do_create_message(channel_id, author_id, params, String.trim(text))
    end
  end

  defp do_create_message(channel_id, author_id, params, text) do
    file_ids =
      params |> Map.get("attachments", []) |> Enum.map(& &1["file_id"]) |> Enum.reject(&is_nil/1)

    cond do
      text == "" and file_ids == [] ->
        {:error, blank_changeset()}

      not Messaging.Membership.can_write?(author_id, channel_id) ->
        {:error, :forbidden}

      not Messaging.RateLimit.allow?("msg:" <> author_id, 10, 10_000) ->
        {:error, :rate_limited}

      true ->
        with {:ok, reply_to_id} <- reply_target(channel_id, params["reply_to_id"]),
             {:ok, attachments} <- Messaging.Files.resolve(file_ids, author_id),
             {:ok, attachments} <- Messaging.Files.notes(attachments, params["attachments"] || []) do
          message =
            %Message{}
            |> Ecto.Changeset.change(%{
              channel_id: channel_id,
              author_id: author_id,
              text: text,
              attachments: attachments,
              reply_to_id: reply_to_id
            })
            |> Repo.insert!()
            |> attach_reply()

          touch_direct(channel_id, text, message.inserted_at)
          {:ok, message, reaction_map([message.id], author_id)}
        end
    end
  end

  def update_message(id, user_id, %{"text" => text}) do
    cond do
      not is_binary(text) or byte_size(text) > @max_text_bytes ->
        {:error, text_error()}

      String.trim(text) == "" ->
        {:error, blank_changeset()}

      true ->
        case Repo.get(Message, id) do
          nil ->
            {:error, :not_found}

          %Message{deleted_at: deleted} when not is_nil(deleted) ->
            {:error, :not_found}

          %Message{author_id: author} when author != user_id ->
            {:error, :forbidden}

          message ->
            cond do
              not Messaging.Membership.can_write?(user_id, message.channel_id) ->
                {:error, :forbidden}

              not Messaging.RateLimit.allow?("edit:" <> user_id, 10, 10_000) ->
                {:error, :rate_limited}

              true ->
                message =
                  message
                  |> Ecto.Changeset.change(%{
                    text: String.trim(text),
                    edited_at: DateTime.utc_now() |> DateTime.truncate(:microsecond)
                  })
                  |> Repo.update!()

                {:ok, attach_reply(message), reaction_map([message.id], user_id)}
            end
        end
    end
  end

  def update_message(_id, _user_id, _), do: {:error, blank_changeset()}

  def delete_message(id, user_id) do
    case Repo.get(Message, id) do
      nil ->
        {:error, :not_found}

      %Message{deleted_at: deleted} when not is_nil(deleted) ->
        {:error, :not_found}

      message ->
        role = Messaging.Membership.role(user_id, message.channel_id)

        if message.author_id == user_id or role == "captain" do
          message
          |> Ecto.Changeset.change(%{
            deleted_at: DateTime.utc_now() |> DateTime.truncate(:microsecond)
          })
          |> Repo.update!()

          {:ok, %{id: message.id, channel_id: message.channel_id}}
        else
          {:error, :forbidden}
        end
    end
  end

  def add_reaction(message_id, user_id, key) do
    cond do
      key not in @keys ->
        {:error, reaction_changeset()}

      true ->
        case Repo.get(Message, message_id) do
          nil ->
            {:error, :not_found}

          %Message{deleted_at: deleted} when not is_nil(deleted) ->
            {:error, :not_found}

          %Message{channel_id: channel_id} = message ->
            if Messaging.Membership.can_write?(user_id, channel_id) do
              %Reaction{}
              |> Ecto.Changeset.change(%{message_id: message_id, user_id: user_id, key: key})
              |> Repo.insert(
                on_conflict: :nothing,
                conflict_target: [:message_id, :user_id, :key]
              )

              {:ok, attach_reply(message), reaction_map([message.id], user_id)}
            else
              {:error, :forbidden}
            end
        end
    end
  end

  def remove_reaction(message_id, user_id, key) do
    with %Message{deleted_at: nil} = message <- Repo.get(Message, message_id),
         true <- Messaging.Membership.can_read?(user_id, message.channel_id) do
      from(r in Reaction,
        where: r.message_id == ^message_id and r.user_id == ^user_id and r.key == ^key
      )
      |> Repo.delete_all()

      {:ok, attach_reply(message), reaction_map([message.id], user_id)}
    else
      nil -> {:error, :not_found}
      %Message{} -> {:error, :not_found}
      false -> {:error, :forbidden}
    end
  end

  def list_dms(user_id) do
    rows =
      from(d in DirectChannel,
        where: d.user_a == ^user_id or d.user_b == ^user_id,
        order_by: [desc_nulls_last: d.last_message_at]
      )
      |> Repo.all()

    Enum.map(rows, fn d ->
      other = if d.user_a == user_id, do: d.user_b, else: d.user_a

      %{
        id: d.channel_id,
        user_id: other,
        last_message: d.last_message,
        last_message_at: d.last_message_at,
        unread: unread(d.channel_id, user_id)
      }
    end)
  end

  def open_dm(user_id, other_id) do
    cond do
      user_id == other_id ->
        {:error, blank_changeset()}

      not uuid?(other_id) ->
        {:error, :not_found}

      true ->
        {a, b} = if user_id < other_id, do: {user_id, other_id}, else: {other_id, user_id}

        case Repo.get_by(DirectChannel, user_a: a, user_b: b) do
          nil ->
            if Messaging.Peers.related?(user_id, other_id),
              do: create_dm(user_id, a, b),
              else: {:error, :not_related}

          existing ->
            {:ok, dm_view(user_id, existing)}
        end
    end
  end

  defp create_dm(user_id, a, b) do
    direct =
      Repo.transaction(fn ->
        channel = %Channel{} |> Ecto.Changeset.change(%{kind: "dm"}) |> Repo.insert!()

        %DirectChannel{}
        |> Ecto.Changeset.change(%{channel_id: channel.id, user_a: a, user_b: b})
        |> Repo.insert!()
      end)
      |> elem(1)

    other_id = if user_id == a, do: b, else: a

    MessagingWeb.Endpoint.broadcast!(
      "user:" <> other_id,
      "dm:created",
      MessagingWeb.DirectJSON.data(dm_view(other_id, direct))
    )

    {:ok, dm_view(user_id, direct)}
  end

  defp dm_view(user_id, direct),
    do: List.first(Enum.filter(list_dms(user_id), &(&1.id == direct.channel_id)))

  def reaction_map(ids, user_id) do
    if ids == [] do
      %{}
    else
      from(r in Reaction, where: r.message_id in ^ids)
      |> Repo.all()
      |> Enum.group_by(& &1.message_id)
      |> Map.new(fn {message_id, rows} ->
        grouped =
          rows
          |> Enum.group_by(& &1.key)
          |> Enum.map(fn {key, list} ->
            %{
              key: key,
              count: length(list),
              reactedByMe: Enum.any?(list, &(&1.user_id == user_id))
            }
          end)

        {message_id, grouped}
      end)
    end
  end

  def mark_read(channel_id, user_id, message_id) do
    cond do
      not Messaging.Membership.can_read?(user_id, channel_id) ->
        {:error, :forbidden}

      true ->
        case Repo.get(Message, message_id) do
          %Message{channel_id: ^channel_id} = message ->
            advance_read(channel_id, user_id, message)

          _ ->
            {:error, read_changeset()}
        end
    end
  end

  def unread_summary(user_id, nickname_hint \\ nil) do
    nickname = nickname_for(user_id, nickname_hint)

    channels_for(user_id)
    |> Enum.map(fn {channel_id, guild_id} ->
      state = Repo.get_by(ReadState, channel_id: channel_id, user_id: user_id)
      last_id = state && state.last_read_message_id
      {unread, mentions} = counts(channel_id, user_id, last_id, nickname)

      %{
        channelId: channel_id,
        guildId: guild_id,
        unread: unread,
        mentions: mentions,
        lastReadMessageId: last_id
      }
    end)
  end

  def channel_access(channel_id, user_id) do
    if Messaging.Membership.can_read?(user_id, channel_id) do
      channel = Repo.get(Channel, channel_id)

      {:ok,
       %{
         guildId: channel && channel.guild_id,
         kind: channel && channel.kind,
         peerIds: if(channel && channel.kind == "dm", do: dm_user_ids(channel_id), else: [])
       }}
    else
      {:error, :forbidden}
    end
  end

  def channel_peers(channel_id) do
    case Repo.get(Channel, channel_id) do
      nil ->
        {:error, :not_found}

      channel ->
        {:ok,
         %{
           kind: channel.kind,
           guildId: channel.guild_id,
           userIds: if(channel.kind == "dm", do: dm_user_ids(channel_id), else: [])
         }}
    end
  end

  def dm_channel_ids(user_id) do
    from(d in DirectChannel,
      where: d.user_a == ^user_id or d.user_b == ^user_id,
      select: d.channel_id
    )
    |> Repo.all()
  end

  defp dm_user_ids(channel_id) do
    case Repo.get_by(DirectChannel, channel_id: channel_id) do
      nil -> []
      row -> [row.user_a, row.user_b]
    end
  end

  def guild_member?(guild_id, user_id) do
    if Repo.get_by(GuildMember, guild_id: guild_id, user_id: user_id) != nil do
      true
    else
      reconcile_member_from_core(guild_id, user_id)
    end
  end

  def reconcile_member_from_core(guild_id, user_id) do
    case Application.get_env(:messaging, :core_url) do
      url when is_binary(url) and url != "" ->
        token =
          Application.fetch_env!(:messaging, :internal_token)
          |> String.trim()
          |> String.trim("\"")

        endpoint =
          String.trim_trailing(url, "/") <> "/internal/guilds/#{guild_id}/members/#{user_id}"

        case Req.get(endpoint,
               headers: [{"x-internal-token", token}, {"x-forwarded-proto", "https"}],
               receive_timeout: 2_000
             ) do
          {:ok, %{status: 200, body: %{"role" => role}}} ->
            now = DateTime.utc_now() |> DateTime.truncate(:microsecond)

            Repo.insert_all(
              "guild_members",
              [
                %{
                  guild_id: Ecto.UUID.dump!(guild_id),
                  user_id: Ecto.UUID.dump!(user_id),
                  role: role,
                  inserted_at: now
                }
              ],
              on_conflict: {:replace, [:role]},
              conflict_target: [:guild_id, :user_id]
            )

            true

          _ ->
            false
        end

      _ ->
        false
    end
  rescue
    _ -> false
  end

  defp maybe_mark_page(_channel_id, _user_id, %{"before" => before}, _) when not is_nil(before),
    do: :ok

  defp maybe_mark_page(channel_id, user_id, _, messages) do
    case List.last(messages) do
      nil -> :ok
      message -> mark_read(channel_id, user_id, message.id)
    end
  end

  defp advance_read(channel_id, user_id, %Message{} = message) do
    current = Repo.get_by(ReadState, channel_id: channel_id, user_id: user_id)

    if newer?(message, current && current.last_read_message_id) do
      now = DateTime.utc_now() |> DateTime.truncate(:microsecond)

      Repo.insert_all(
        "read_states",
        [
          %{
            user_id: Ecto.UUID.dump!(user_id),
            channel_id: Ecto.UUID.dump!(channel_id),
            last_read_message_id: Ecto.UUID.dump!(message.id),
            last_read_at: now
          }
        ],
        on_conflict: {:replace, [:last_read_message_id, :last_read_at]},
        conflict_target: [:user_id, :channel_id]
      )

      MessagingWeb.Endpoint.broadcast!("user:" <> user_id, "read:changed", %{
        channelId: channel_id,
        lastReadMessageId: message.id
      })

      {:ok, message.id, true}
    else
      {:ok, current && current.last_read_message_id, false}
    end
  end

  defp newer?(_message, nil), do: true

  defp newer?(message, last_id) do
    case Repo.get(Message, last_id) do
      nil -> true
      last -> DateTime.compare(message.inserted_at, last.inserted_at) == :gt
    end
  end

  defp counts(channel_id, user_id, last_id, nickname) do
    after_cursor =
      case last_id && Repo.get(Message, last_id) do
        %Message{inserted_at: at} -> at
        _ -> nil
      end

    base =
      from m in Message,
        where: m.channel_id == ^channel_id and m.author_id != ^user_id and is_nil(m.deleted_at)

    base =
      if after_cursor do
        where(base, [m], m.inserted_at > ^after_cursor)
      else
        base
      end

    unread = base |> select([m], count(m.id)) |> Repo.one() |> cap()

    # Ник нельзя подставлять в ILIKE, если его нет: нулевой байт Postgrex отвергает,
    # и падают GET /me/unread и GET /dms. Без ника считаем только @everyone.
    mentions =
      base
      |> mention_query(nickname)
      |> select([m], count(m.id))
      |> Repo.one()
      |> cap()

    {unread, mentions}
  end

  defp nickname_for(user_id, hint) do
    case Repo.get(User, user_id) do
      %{nickname: nick} when is_binary(nick) and nick != "" -> nick
      _ -> if is_binary(hint) and hint != "", do: hint, else: nil
    end
  end

  defp mention_query(query, nickname) when is_binary(nickname) and nickname != "" do
    where(query, [m], ilike(m.text, ^mention_pattern(nickname)) or ilike(m.text, "%@everyone%"))
  end

  defp mention_query(query, _), do: where(query, [m], ilike(m.text, "%@everyone%"))

  defp mention_pattern(nickname) do
    escaped =
      nickname
      |> String.replace("\\", "\\\\")
      |> String.replace("%", "\\%")
      |> String.replace("_", "\\_")

    "%@" <> escaped <> "%"
  end

  defp cap(nil), do: 0
  defp cap(n) when n > 99, do: 99
  defp cap(n), do: n

  defp channels_for(user_id) do
    guild_ids = from(m in GuildMember, where: m.user_id == ^user_id, select: m.guild_id)

    guild_channels =
      from(c in Channel, where: c.guild_id in subquery(guild_ids), select: {c.id, c.guild_id})
      |> Repo.all()

    dms =
      from(d in DirectChannel,
        where: d.user_a == ^user_id or d.user_b == ^user_id,
        select: {d.channel_id, nil}
      )
      |> Repo.all()

    guild_channels ++ dms
  end

  defp unread(channel_id, user_id) do
    state = Repo.get_by(ReadState, channel_id: channel_id, user_id: user_id)
    {count, _} = counts(channel_id, user_id, state && state.last_read_message_id, nil)
    count
  end

  defp reply_target(_channel_id, nil), do: {:ok, nil}
  defp reply_target(_channel_id, ""), do: {:ok, nil}

  defp reply_target(channel_id, id) do
    case Repo.get(Message, id) do
      %Message{channel_id: ^channel_id, deleted_at: nil} ->
        {:ok, id}

      _ ->
        {:error, reply_changeset()}
    end
  end

  defp attach_replies(messages) do
    ids = messages |> Enum.map(& &1.reply_to_id) |> Enum.reject(&is_nil/1) |> Enum.uniq()

    originals =
      if ids == [] do
        %{}
      else
        from(m in Message, where: m.id in ^ids) |> Repo.all() |> Map.new(&{&1.id, &1})
      end

    Enum.map(messages, fn message ->
      %{message | reply: reply_view(message.reply_to_id, originals[message.reply_to_id])}
    end)
  end

  defp attach_reply(%Message{reply_to_id: nil} = message), do: %{message | reply: nil}

  defp attach_reply(%Message{} = message) do
    %{message | reply: reply_view(message.reply_to_id, Repo.get(Message, message.reply_to_id))}
  end

  defp reply_view(nil, _), do: nil

  defp reply_view(id, nil) do
    %{id: id, authorId: nil, text: "", deleted: true}
  end

  defp reply_view(_id, %Message{deleted_at: deleted} = original) when not is_nil(deleted) do
    %{id: original.id, authorId: original.author_id, text: "", deleted: true}
  end

  defp reply_view(_id, %Message{} = original) do
    %{
      id: original.id,
      authorId: original.author_id,
      text: String.slice(original.text || "", 0, 140)
    }
  end

  defp reply_changeset do
    %Message{}
    |> Ecto.Changeset.change(%{})
    |> Ecto.Changeset.add_error(
      :reply_to_id,
      "Можно ответить только на сообщение из этого канала"
    )
  end

  defp read_changeset do
    %ReadState{}
    |> Ecto.Changeset.change(%{})
    |> Ecto.Changeset.add_error(:message_id, "Такого сообщения в канале нет")
  end

  defp touch_direct(channel_id, text, at) do
    preview = if text == "", do: "Вложение", else: String.slice(text, 0, 140)

    from(d in DirectChannel, where: d.channel_id == ^channel_id)
    |> Repo.update_all(set: [last_message: preview, last_message_at: at])
  end

  defp text_error do
    %Message{}
    |> Ecto.Changeset.change()
    |> Ecto.Changeset.add_error(:text, "До 16000 байт UTF-8")
  end

  defp attachment_error do
    %Message{}
    |> Ecto.Changeset.change()
    |> Ecto.Changeset.add_error(:attachments, "До 10 вложений")
  end

  defp blank_changeset do
    %Message{}
    |> Ecto.Changeset.change(%{})
    |> Ecto.Changeset.add_error(:text, "Напишите сообщение или прикрепите файл")
  end

  defp reaction_changeset do
    %Reaction{}
    |> Ecto.Changeset.change(%{})
    |> Ecto.Changeset.add_error(:key, "Неизвестная реакция")
  end

  defp uuid?(id) do
    match?({:ok, _}, Ecto.UUID.cast(id))
  end
end
