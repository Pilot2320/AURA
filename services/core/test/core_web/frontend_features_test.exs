defmodule CoreWeb.FrontendFeaturesTest do
  use CoreWeb.ConnCase, async: true
  alias Core.Repo

  setup %{conn: conn} do
    captain = Ecto.UUID.generate()
    member = Ecto.UUID.generate()
    a = authed(conn, captain, "captain")
    b = authed(build_conn(), member, "member")
    for c <- [a, b], do: json_response(get(c, "/users/me"), 200)

    %{"id" => guild} =
      json_response(post(a, "/guilds", %{name: "Test clan", short: "TC", kind: "clan"}), 201)

    :ok = Core.Guilds.join(guild, member)
    %{a: a, b: b, captain: captain, member: member, guild: guild}
  end

  test "приглашение с новым криптографическим кодом открывается гостю", %{a: a, guild: guild} do
    codes =
      for _ <- 1..20 do
        %{"code" => code} = json_response(post(a, "/guilds/#{guild}/invites", %{}), 201)
        assert code =~ ~r/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{12}$/
        code
      end

    assert length(Enum.uniq(codes)) == 20
    assert json_response(get(build_conn(), "/invites/#{hd(codes)}"), 200)
  end

  test "оформление сохраняется, видно другим; сброс и валидация", %{
    a: a,
    b: b,
    captain: id,
    guild: guild
  } do
    look = %{
      "nick" => %{"style" => "gradient", "colors" => ["#abcdef", "#123456"], "font" => "caps"},
      "frame" => "ice",
      "card" => %{"pattern" => "diamonds", "colors" => ["#123456", "#abcdef"]},
      "status" => %{"text" => "Пати", "emoji" => "🎯"},
      "unknown" => "discard"
    }

    assert %{"look" => saved} = json_response(patch(a, "/users/me", %{look: look}), 200)
    refute Map.has_key?(saved, "unknown")
    assert %{"look" => ^saved} = json_response(get(b, "/users/#{id}"), 200)

    assert Enum.any?(
             json_response(get(b, "/guilds/#{guild}/members"), 200),
             &(&1["id"] == id and &1["look"] == saved)
           )

    for bad <- [
          %{nick: %{style: "gradient", colors: ["red", "blue"]}},
          %{frame: "evil"},
          %{status: %{text: String.duplicate("я", 61)}},
          %{page: %{links: ["javascript:alert(1)"]}},
          %{page: %{gallery: [%{url: "https://evil.test/x"}]}},
          %{page: %{games: [String.duplicate("a", 2100)]}}
        ] do
      assert json_response(patch(a, "/users/me", %{look: bad}), 422)["error"]["fields"]["look"]
    end

    assert json_response(patch(a, "/users/me", %{look: nil}), 200)
    refute Map.has_key?(json_response(get(a, "/users/me"), 200), "look")
  end

  test "турнир: запрет рядовому, отмена, live, завершение и закрытая регистрация", %{
    a: a,
    b: b,
    guild: guild
  } do
    attrs = %{
      title: "Турнир",
      prize: "Кубок",
      teamsMax: 4,
      startsAt: DateTime.add(DateTime.utc_now(), 3600) |> DateTime.to_iso8601()
    }

    %{"id" => id} = json_response(post(a, "/guilds/#{guild}/tournaments", attrs), 201)
    assert json_response(post(b, "/tournaments/#{id}/finish", %{}), 403)
    assert json_response(post(a, "/tournaments/#{id}/finish", %{}), 409)
    assert response(delete(a, "/tournaments/#{id}"), 204) == ""
    assert json_response(post(b, "/tournaments/#{id}/join", %{}), 409)
    assert json_response(get(a, "/guilds/#{guild}/tournaments/upcoming"), 200) == nil
    %{"id" => live_id} = json_response(post(a, "/guilds/#{guild}/tournaments", attrs), 201)

    Repo.get!(Core.Tournaments.Tournament, live_id)
    |> Ecto.Changeset.change(starts_at: DateTime.add(DateTime.utc_now(), -10))
    |> Repo.update!()

    assert %{"status" => "live"} =
             json_response(get(b, "/guilds/#{guild}/tournaments/upcoming"), 200)

    assert json_response(delete(b, "/tournaments/#{live_id}/join"), 409)

    assert %{"status" => "finished", "winner" => "Night Raid"} =
             json_response(
               post(a, "/tournaments/#{live_id}/finish", %{winner: " Night Raid "}),
               200
             )

    assert json_response(post(a, "/tournaments/#{live_id}/finish", %{}), 409)
  end
end
