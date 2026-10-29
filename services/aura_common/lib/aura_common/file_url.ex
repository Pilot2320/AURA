defmodule AuraCommon.FileUrl do
  @moduledoc """
  Подписанные ссылки на файлы media: `/api/media/files/<id>?e=<срок>&s=<подпись>`.

  Раньше `/api/media/files/<id>` отдавал любой файл любому, у кого есть ссылка, — в том числе без входа:
  фото из личек, голосовые, кружки. Теперь media отдаёт файл, только если подпись верна и срок не вышел.

  Подпись — HMAC-SHA256 от `id.срок` на ключе, производном от общего внутреннего токена (новых переменных
  окружения не нужно). Срок округлён до суток и лежит в пределах 7–8 дней: в течение дня ссылка одна и та же
  (браузер её кэширует), а пересланная наружу перестаёт работать через неделю. Сервисы подписывают ссылку
  в момент ответа, поэтому ссылки в старых сообщениях всегда свежие.
  """

  @day 86_400
  @valid_days 7

  @doc "Подписанная ссылка на файл; nil — нет файла"
  def sign(nil, _token), do: nil

  def sign(file_id, token) when is_binary(file_id) and is_binary(token) do
    sign(file_id, token, System.system_time(:second))
  end

  @doc false
  def sign(file_id, token, now) do
    expires = (div(now, @day) + @valid_days + 1) * @day
    "/api/media/files/#{file_id}?e=#{expires}&s=#{signature(file_id, expires, token)}"
  end

  @doc "Подпись верна и срок не вышел (сравнение за постоянное время)"
  def valid?(file_id, expires, sig, token, now \\ System.system_time(:second))

  def valid?(file_id, expires, sig, token, now)
      when is_binary(file_id) and is_binary(expires) and is_binary(sig) and is_binary(token) do
    case Integer.parse(expires) do
      {exp, ""} when exp > now -> Plug.Crypto.secure_compare(signature(file_id, exp, token), sig)
      _ -> false
    end
  end

  def valid?(_file_id, _expires, _sig, _token, _now), do: false

  @doc "До какого момента (unix) действует ссылка — для заголовков кэша"
  def expires_at(expires) when is_binary(expires) do
    case Integer.parse(expires) do
      {exp, ""} -> exp
      _ -> 0
    end
  end

  defp signature(file_id, expires, token) do
    key = :crypto.mac(:hmac, :sha256, token, "aura-media-files")

    :crypto.mac(:hmac, :sha256, key, "#{file_id}.#{expires}")
    |> binary_part(0, 16)
    |> Base.url_encode64(padding: false)
  end
end
