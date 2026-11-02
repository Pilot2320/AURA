defmodule Core.Steam do
  import Core.EconomyDB
  @minimum 76_561_197_960_265_728
  @maximum 76_561_202_255_233_023

  def link(user, input, shared) when is_boolean(shared) do
    with {:ok, id} <- resolve(input) do
      transaction(fn ->
        query(
          "INSERT INTO steam_links(user_id,steam_id,shared) VALUES($1,$2,$3) ON CONFLICT(user_id) DO UPDATE SET steam_id=EXCLUDED.steam_id,shared=EXCLUDED.shared,updated_at=now()",
          [uuid(user), id, shared]
        )

        %{"steamId" => id, "ownershipVerified" => false, "shared" => shared}
      end)
    end
  end

  def link(_, _, _), do: {:error, :invalid_economy_request}

  def saved_link(user) do
    case one("SELECT steam_id,shared FROM steam_links WHERE user_id=$1", [uuid(user)]) do
      nil ->
        {:error, :not_found}

      link ->
        {:ok,
         %{
           "steamId" => link["steam_id"],
           "shared" => link["shared"],
           "ownershipVerified" => false
         }}
    end
  end

  def unlink(user) do
    query("DELETE FROM steam_links WHERE user_id=$1", [uuid(user)])
    {:ok, %{"linked" => false}}
  end

  def show(user, viewer, offset \\ 0) do
    with {:ok, _} <- Core.Accounts.get_user(user),
         link when not is_nil(link) <-
           one("SELECT steam_id,shared FROM steam_links WHERE user_id=$1", [uuid(user)]),
         true <- link["shared"] or user == viewer,
         {:ok, snapshot, fetched, stale} <- cached(link["steam_id"]) do
      games = snapshot["games"] || []

      index =
        case Integer.parse(to_string(offset)) do
          {n, ""} when n >= 0 and n <= 100_000 -> n
          _ -> 0
        end

      {:ok,
       Map.merge(Map.drop(snapshot, ["games"]), %{
         "steamId" => link["steam_id"],
         "ownershipVerified" => false,
         "shared" => link["shared"],
         "fetchedAt" => fetched,
         "stale" => stale,
         "games" => Enum.slice(games, index, 100),
         "nextOffset" => if(index + 100 < length(games), do: index + 100, else: nil)
       })}
    else
      nil -> {:error, :not_found}
      false -> {:error, :not_found}
      error -> error
    end
  end

  def resolve(input) when is_binary(input) and byte_size(input) <= 200 do
    trimmed = String.trim(input)
    uri = URI.parse(trimmed)

    cond do
      valid_id?(trimmed) ->
        {:ok, trimmed}

      uri.scheme == "https" and uri.host == "steamcommunity.com" and is_nil(uri.userinfo) and
        uri.port == 443 and is_nil(uri.query) and is_nil(uri.fragment) ->
        case String.split(uri.path || "", "/", trim: true) do
          ["profiles", id] ->
            if valid_id?(id), do: {:ok, id}, else: {:error, :invalid_steam_id}

          ["id", vanity] ->
            if Regex.match?(~r/^[a-zA-Z0-9_-]{1,64}$/, vanity) do
              with {:ok, %{"response" => %{"steamid" => id, "success" => 1}}} <-
                     api("ISteamUser/ResolveVanityURL/v1/", vanityurl: vanity),
                   true <- valid_id?(id) do
                {:ok, id}
              else
                {:error, reason} -> {:error, reason}
                _ -> {:error, :invalid_steam_id}
              end
            else
              {:error, :invalid_steam_id}
            end

          _ ->
            {:error, :invalid_steam_id}
        end

      true ->
        {:error, :invalid_steam_id}
    end
  end

  def resolve(_), do: {:error, :invalid_steam_id}

  defp valid_id?(id) when is_binary(id) do
    case Integer.parse(id) do
      {n, ""} -> byte_size(id) == 17 and n in @minimum..@maximum
      _ -> false
    end
  end

  defp valid_id?(_), do: false

  defp cached(id) do
    now = DateTime.utc_now()
    query("INSERT INTO steam_cache(steam_id) VALUES($1) ON CONFLICT DO NOTHING", [id])
    row = one("SELECT * FROM steam_cache WHERE steam_id=$1", [id])
    fresh = row["fetched_at"] && DateTime.diff(now, row["fetched_at"]) < 60

    if fresh do
      {:ok, row["snapshot"], row["fetched_at"], false}
    else
      lease =
        query(
          "UPDATE steam_cache SET retry_at=$2 WHERE steam_id=$1 AND (retry_at IS NULL OR retry_at<$3)",
          [id, DateTime.add(now, 30), now]
        )

      if lease.num_rows == 1 do
        case fetch(id) do
          {:ok, snapshot} ->
            query("UPDATE steam_cache SET snapshot=$2,fetched_at=$3 WHERE steam_id=$1", [
              id,
              snapshot,
              now
            ])

            {:ok, snapshot, now, false}

          error ->
            stale(row, error)
        end
      else
        stale(row, {:error, :unavailable})
      end
    end
  end

  defp stale(row, error) do
    if row["snapshot"] && row["fetched_at"] &&
         DateTime.diff(DateTime.utc_now(), row["fetched_at"]) <= 900,
       do: {:ok, Map.put(row["snapshot"], "currentGame", nil), row["fetched_at"], true},
       else: error
  end

  defp fetch(id) do
    with {:ok, %{"response" => %{"players" => [player | _]}}} <-
           api("ISteamUser/GetPlayerSummaries/v2/", steamids: id),
         {:ok, %{"response" => owned}} <-
           api("IPlayerService/GetOwnedGames/v1/",
             steamid: id,
             include_appinfo: true,
             include_played_free_games: true
           ) do
      games =
        for game <- owned["games"] || [], is_integer(game["appid"]) do
          %{
            "appId" => game["appid"],
            "name" => game["name"],
            "playtimeMinutes" => max(0, game["playtime_forever"] || 0),
            "recentMinutes" => max(0, game["playtime_2weeks"] || 0)
          }
        end
        |> Enum.sort_by(&(-&1["playtimeMinutes"]))

      {:ok,
       %{
         "personaName" => player["personaname"],
         "profileUrl" => "https://steamcommunity.com/profiles/" <> id <> "/",
         "visibility" =>
           if(player["communityvisibilitystate"] == 3, do: "public", else: "private"),
         "gameDetailsAvailable" =>
           Map.has_key?(owned, "games") or Map.has_key?(owned, "game_count"),
         "currentGame" =>
           if(player["gameid"],
             do: %{"appId" => player["gameid"], "name" => player["gameextrainfo"]},
             else: nil
           ),
         "gameCount" => owned["game_count"],
         "totalPlaytimeMinutes" =>
           if(Map.has_key?(owned, "games") or Map.has_key?(owned, "game_count"),
             do: Enum.sum(Enum.map(games, & &1["playtimeMinutes"])),
             else: nil
           ),
         "games" => games
       }}
    else
      {:error, reason} -> {:error, reason}
      _ -> {:error, :steam_unavailable}
    end
  end

  defp api(path, params) do
    key = Application.get_env(:core, :steam_api_key, "")

    if is_binary(key) and key != "" do
      base = Application.get_env(:core, :steam_api_url, "https://api.steampowered.com/")

      case Req.get(base <> path,
             params: [key: key] ++ params,
             retry: false,
             redirect: false,
             receive_timeout: 5000,
             connect_options: [timeout: 2000]
           ) do
        {:ok, %{status: 200, body: body}} when is_map(body) -> {:ok, body}
        _ -> {:error, :steam_unavailable}
      end
    else
      {:error, :steam_not_configured}
    end
  end
end
