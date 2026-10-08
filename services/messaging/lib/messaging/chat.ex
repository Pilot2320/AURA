defmodule Messaging.Chat do
  import Ecto.Query
  alias Messaging.Chat.{DirectChannel, Message, Reaction, Read}
  alias Messaging.Directory.Channel
  alias Messaging.Repo

  @keys ~w(fire thumbs-up gg heart)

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

      messages = query |> Repo.all() |> Enum.reverse()
      mark_read(channel_id, user_id)
      {:ok, messages, reaction_map(Enum.map(messages, & &1.id), user_id)}
    else
      {:error, :forbidden}
    end
  end

  def create_message(channel_id, author_id, params) do
    text = params |> Map.get("text", "") |> to_string() |> String.trim()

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
        with {:ok, attachments} <- Messaging.Files.resolve(file_ids, author_id) do
          message =
            %Message{}
            |> Ecto.Changeset.change(%{
              channel_id: channel_id,
              author_id: author_id,
              text: text,
              attachments: attachments
            })
            |> Repo.insert!()

          touch_direct(channel_id, text, message.inserted_at)
          {:ok, message, reaction_map([message.id], author_id)}
        end
    end
  end

  def update_message(id, user_id, %{"text" => text}) do
    text = text |> to_string() |> String.trim()

    cond do
      text == "" ->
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
            message =
              message
              |> Ecto.Changeset.change(%{
                text: text,
                edited_at: DateTime.utc_now() |> DateTime.truncate(:microsecond)
              })
              |> Repo.update!()

            {:ok, message, reaction_map([message.id], user_id)}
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
              |> Repo.insert(on_conflict: :nothing, conflict_target: [:message_id, :user_id, :key])

              {:ok, message, reaction_map([message.id], user_id)}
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

      {:ok, message, reaction_map([message.id], user_id)}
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

        direct =
          case Repo.get_by(DirectChannel, user_a: a, user_b: b) do
            nil ->
              Repo.transaction(fn ->
                channel = %Channel{} |> Ecto.Changeset.change(%{kind: "dm"}) |> Repo.insert!()

                %DirectChannel{}
                |> Ecto.Changeset.change(%{channel_id: channel.id, user_a: a, user_b: b})
                |> Repo.insert!()
              end)
              |> elem(1)

            existing ->
              existing
          end

        {:ok, List.first(Enum.filter(list_dms(user_id), &(&1.id == direct.channel_id)))}
    end
  end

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

  defp mark_read(channel_id, user_id) do
    now = DateTime.utc_now() |> DateTime.truncate(:microsecond)

    Repo.insert_all(
      "reads",
      [
        %{
          channel_id: Ecto.UUID.dump!(channel_id),
          user_id: Ecto.UUID.dump!(user_id),
          last_read_at: now
        }
      ],
      on_conflict: {:replace, [:last_read_at]},
      conflict_target: [:channel_id, :user_id]
    )
  end

  defp unread(channel_id, user_id) do
    read = Repo.get_by(Read, channel_id: channel_id, user_id: user_id)

    query =
      from m in Message,
        where: m.channel_id == ^channel_id and m.author_id != ^user_id and is_nil(m.deleted_at),
        select: count(m.id)

    query =
      if read do
        where(query, [m], m.inserted_at > ^read.last_read_at)
      else
        query
      end

    Repo.one(query) || 0
  end

  defp touch_direct(channel_id, text, at) do
    preview = if text == "", do: "Вложение", else: String.slice(text, 0, 140)

    from(d in DirectChannel, where: d.channel_id == ^channel_id)
    |> Repo.update_all(set: [last_message: preview, last_message_at: at])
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

defmodule Messaging.RateLimit do
  @table :messaging_limits

  def setup do
    if :ets.whereis(@table) == :undefined, do: :ets.new(@table, [:named_table, :public, :set])
    :ok
  end

  def allow?(key, limit, window_ms) do
    now = System.system_time(:millisecond)

    hits =
      case :ets.lookup(@table, key) do
        [{^key, stamps}] -> Enum.filter(stamps, &(now - &1 < window_ms))
        [] -> []
      end

    if length(hits) >= limit do
      :ets.insert(@table, {key, hits})
      false
    else
      :ets.insert(@table, {key, [now | hits]})
      true
    end
  end
end
