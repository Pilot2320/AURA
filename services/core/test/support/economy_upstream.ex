defmodule Core.EconomyUpstream do
  import Plug.Conn
  def init(opts), do: opts

  def call(conn, opts) do
    state = Agent.get(opts[:agent], & &1)

    cond do
      String.starts_with?(conn.request_path, "/internal/files/") ->
        send_resp(conn, 503, "")

      state[:fail] == true and not String.starts_with?(conn.request_path, "/internal/") ->
        send_resp(conn, 503, "")

      String.starts_with?(conn.request_path, "/internal/users/") ->
        body = %{
          "email" => state[:email] || "dev@example.test",
          "verified" => Map.get(state, :verified, true),
          "banned" => Map.get(state, :banned, false),
          "registeredAt" => "2026-01-01T00:00:00Z",
          "referralCode" => nil
        }

        reply(conn, body)

      String.contains?(conn.request_path, "GetPlayerSummaries") ->
        if state[:owner], do: send(state[:owner], :steam_summary)

        reply(conn, %{
          "response" => %{
            "players" => [
              %{
                "steamid" => "76561198000000000",
                "personaname" => "Player",
                "communityvisibilitystate" => if(state[:private], do: 1, else: 3),
                "gameid" => "730",
                "gameextrainfo" => "Counter-Strike"
              }
            ]
          }
        })

      String.contains?(conn.request_path, "GetOwnedGames") ->
        reply(conn, %{
          "response" =>
            if(state[:private],
              do: %{},
              else: %{
                "game_count" => 2,
                "games" => [
                  %{"appid" => 730, "name" => "CS", "playtime_forever" => 120},
                  %{"appid" => 570, "name" => "Dota", "playtime_forever" => 180}
                ]
              }
            )
        })

      true ->
        send_resp(conn, 404, "")
    end
  end

  defp reply(conn, body),
    do: conn |> put_resp_content_type("application/json") |> send_resp(200, Jason.encode!(body))
end
