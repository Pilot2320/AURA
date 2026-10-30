defmodule Media.LiveKitAdmin do
  require Logger
  def rooms, do: rpc("ListRooms", %{}, nil)
  def participants(room), do: rpc("ListParticipants", %{room: room}, room)

  def remove(room, identity),
    do: rpc("RemoveParticipant", %{room: room, identity: identity}, room)

  defp rpc(method, body, room) do
    if Application.get_env(:media, :livekit_admin, true) do
      now = System.system_time(:second)
      grant = if room, do: %{"roomAdmin" => true, "room" => room}, else: %{"roomList" => true}
      signer = Joken.Signer.create("HS256", Application.fetch_env!(:media, :livekit_api_secret))

      {:ok, token, _} =
        Joken.generate_and_sign(
          %{},
          %{
            "iss" => Application.fetch_env!(:media, :livekit_api_key),
            "sub" => "aura-security",
            "nbf" => now - 5,
            "exp" => now + 60,
            "video" => grant
          },
          signer
        )

      base =
        Application.fetch_env!(:media, :livekit_url)
        |> String.replace_prefix("ws://", "http://")
        |> String.replace_prefix("wss://", "https://")

      case Req.post(String.trim_trailing(base, "/") <> "/twirp/livekit.RoomService/" <> method,
             json: body,
             headers: [{"authorization", "Bearer " <> token}],
             retry: false,
             receive_timeout: 3_000,
             connect_options: [timeout: 2_000]
           ) do
        {:ok, %{status: 200, body: result}} ->
          {:ok, result}

        {:ok, %{status: 404}} when method == "RemoveParticipant" ->
          {:ok, %{}}

        error ->
          Logger.error("LiveKit admin #{method} failed: #{inspect(status(error))}")
          {:error, :unavailable}
      end
    else
      {:ok, %{}}
    end
  end

  defp status({:ok, %{status: status}}), do: status
  defp status({:error, reason}), do: reason
end
