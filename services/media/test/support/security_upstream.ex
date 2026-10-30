defmodule Media.SecurityUpstream do
  @behaviour Plug
  def init(opts), do: opts

  def call(conn, opts) do
    sid = Keyword.fetch!(opts, :sid)

    {status, body} =
      case conn.request_path do
        "/internal/sessions/" <> rest ->
          if String.starts_with?(rest, sid <> "/"), do: {200, %{active: true}}, else: {401, %{}}

        "/internal/channels/" <> _ ->
          {200, %{kind: "voice", guildId: Ecto.UUID.generate()}}

        "/twirp/livekit.RoomService/ListRooms" ->
          {200, %{rooms: [%{name: "voice-" <> Keyword.fetch!(opts, :channel)}]}}

        "/twirp/livekit.RoomService/ListParticipants" ->
          {200, %{participants: [%{identity: Keyword.fetch!(opts, :identity)}]}}

        "/twirp/livekit.RoomService/RemoveParticipant" ->
          send(Keyword.fetch!(opts, :owner), :participant_removed)
          {200, %{}}

        _ ->
          {404, %{}}
      end

    conn
    |> Plug.Conn.put_resp_content_type("application/json")
    |> Plug.Conn.send_resp(status, Jason.encode!(body))
  end
end
