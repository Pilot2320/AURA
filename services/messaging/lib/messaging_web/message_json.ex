defmodule MessagingWeb.MessageJSON do
  def index(%{messages: messages, reactions: reactions}) do
    Enum.map(messages, &data(&1, Map.get(reactions, &1.id, [])))
  end

  def show(%{message: message, reactions: reactions}) do
    data(message, Map.get(reactions, message.id, []))
  end

  def data(message, reactions) do
    body = %{
      id: message.id,
      channelId: message.channel_id,
      authorId: message.author_id,
      text: message.text,
      createdAt: message.inserted_at,
      reactions: normalize(reactions),
      attachments: Enum.map(message.attachments || [], &atomize/1)
    }

    body =
      if message.edited_at, do: Map.put(body, :editedAt, message.edited_at), else: body

    if message.reply, do: Map.put(body, :replyTo, message.reply), else: body
  end

  defp normalize(reactions) do
    Enum.map(reactions, fn
      %{key: key, count: count, reactedByMe: me} -> %{key: key, count: count, reactedByMe: me}
      %{key: key, count: count, reacted_by_me: me} -> %{key: key, count: count, reactedByMe: me}
    end)
  end

  defp file_url(file_id, _stored) when is_binary(file_id),
    do: AuraCommon.FileUrl.sign(file_id, Application.fetch_env!(:messaging, :internal_token))

  defp file_url(_file_id, stored), do: stored

  defp atomize(map) when is_map(map) do
    %{
      kind: map["kind"] || map[:kind],
      note: map["note"] || map[:note],
      fileId: map["fileId"] || map[:fileId],
      name: map["name"] || map[:name],
      # Ссылка подписывается при каждой выдаче (AuraCommon.FileUrl): в сообщении хранится снимок, а подпись
      # со сроком — значит, и в старых сообщениях ссылка всегда свежая
      url: file_url(map["fileId"] || map[:fileId], map["url"] || map[:url]),
      sizeBytes: map["sizeBytes"] || map[:sizeBytes],
      contentType: map["contentType"] || map[:contentType]
    }
  end
end

defmodule MessagingWeb.DirectJSON do
  def index(%{dms: dms}), do: Enum.map(dms, &data/1)
  def show(%{dm: dm}), do: data(dm)

  def data(dm) do
    %{
      id: dm.id,
      userId: dm.user_id,
      lastMessage: dm.last_message,
      lastMessageAt: dm.last_message_at,
      unread: dm.unread
    }
  end
end
