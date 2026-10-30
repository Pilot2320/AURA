defmodule Media.Admission do
  @moduledoc "LiveKit signaling admission checks both initial connections and reconnects."

  def identity(user, sid) when is_binary(sid), do: user <> ":" <> sid
  def identity(user, nil), do: user

  def parse_identity(identity) when is_binary(identity) do
    with [user, sid] <- String.split(identity, ":"),
         {:ok, _} <- Ecto.UUID.cast(user),
         {:ok, _} <- Ecto.UUID.cast(sid) do
      {:ok, user, sid}
    else
      _ -> {:error, :unauthorized}
    end
  end

  def parse_identity(_), do: {:error, :unauthorized}

  def token(raw) when is_binary(raw) do
    signer = Joken.Signer.create("HS256", Application.fetch_env!(:media, :livekit_api_secret))
    now = System.system_time(:second)

    with {:ok, claims} <- Joken.verify(raw, signer),
         true <- claims["iss"] == Application.fetch_env!(:media, :livekit_api_key),
         exp when is_integer(exp) and exp > now <- claims["exp"],
         nbf when is_integer(nbf) and nbf <= now + 5 <- claims["nbf"],
         %{"room" => room, "roomJoin" => true} <- claims["video"] do
      allowed(claims["sub"], room)
    else
      _ -> {:error, :unauthorized}
    end
  end

  def token(_), do: {:error, :unauthorized}

  def allowed(identity, room) do
    with {:ok, user, sid} <- parse_identity(identity),
         :ok <- AuraCommon.AccessSession.check(:media, %{"sub" => user, "sid" => sid}) do
      room_access(user, room)
    end
  end

  defp room_access(user, "voice-" <> id) do
    with {:ok, _} <- Ecto.UUID.cast(id),
         {:ok, access} <- Media.Channels.authorize(user, id) do
      if access.kind == "dm", do: :ok, else: core_access(user, id)
    else
      :error -> {:error, :forbidden}
      error -> error
    end
  end

  defp room_access(user, "stream-" <> id) do
    with {:ok, _} <- Ecto.UUID.cast(id),
         %Media.Streams.Stream{status: "live"} = stream <-
           Media.Repo.get(Media.Streams.Stream, id) do
      if stream.host_id == user and stream.guild_id,
        do: Media.Channels.check_member(user, stream.guild_id),
        else: :ok
    else
      _ -> {:error, :forbidden}
    end
  end

  defp room_access(_, _), do: {:error, :forbidden}

  defp core_access(user, channel) do
    base = Application.get_env(:media, :core_url)

    if is_binary(base) do
      case Req.get(
             String.trim_trailing(base, "/") <> "/internal/channels/#{channel}/access/#{user}",
             headers: [
               {"x-internal-token", Application.fetch_env!(:media, :internal_token)},
               {"x-forwarded-proto", "https"}
             ],
             retry: false,
             receive_timeout: 2_000
           ) do
        {:ok, %{status: 200, body: %{"kind" => "voice"}}} -> :ok
        {:ok, %{status: status}} when status in [403, 404] -> {:error, :forbidden}
        _ -> {:error, :unavailable}
      end
    else
      {:error, :unavailable}
    end
  end
end
