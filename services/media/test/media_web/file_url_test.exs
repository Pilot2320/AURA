defmodule MediaWeb.FileUrlTest do
  use MediaWeb.ConnCase, async: true

  alias AuraCommon.FileUrl

  @token "test-internal-token-xxxxxxxxxxxx"
  @id "11111111-2222-4333-8444-555555555555"

  defp parts(url) do
    %URI{path: path, query: query} = URI.parse(url)
    %{"e" => e, "s" => s} = URI.decode_query(query)
    {Path.basename(path), e, s}
  end

  describe "AuraCommon.FileUrl" do
    test "подписанная ссылка проходит проверку" do
      {id, e, s} = parts(FileUrl.sign(@id, @token))
      assert id == @id
      assert FileUrl.valid?(id, e, s, @token)
    end

    test "просроченная ссылка не проходит" do
      long_ago = System.system_time(:second) - 30 * 86_400
      {id, e, s} = parts(FileUrl.sign(@id, @token, long_ago))
      refute FileUrl.valid?(id, e, s, @token)
    end

    test "подпись от одного файла не открывает другой" do
      {_id, e, s} = parts(FileUrl.sign(@id, @token))
      refute FileUrl.valid?("99999999-2222-4333-8444-555555555555", e, s, @token)
    end

    test "подменённый срок или подпись не проходят" do
      {id, e, s} = parts(FileUrl.sign(@id, @token))
      refute FileUrl.valid?(id, Integer.to_string(String.to_integer(e) + 86_400), s, @token)
      tampered = if String.starts_with?(s, "A"), do: "B", else: "A"
      refute FileUrl.valid?(id, e, tampered <> String.slice(s, 1..-1//1), @token)
      refute FileUrl.valid?(id, e, s, "other-token-xxxxxxxxxxxxxxxxxx")
      refute FileUrl.valid?(id, nil, nil, @token)
    end

    test "в течение суток ссылка одна и та же — браузер её кэширует" do
      now = System.system_time(:second)
      day_start = div(now, 86_400) * 86_400

      assert FileUrl.sign(@id, @token, day_start + 10) ==
               FileUrl.sign(@id, @token, day_start + 80_000)
    end
  end

  describe "GET /media/files/:id" do
    test "без подписи — 403", %{conn: conn} do
      assert conn |> get("/media/files/#{@id}") |> json_response(403)
    end

    test "с чужой подписью — 403", %{conn: conn} do
      assert conn
             |> get("/media/files/#{@id}?e=9999999999&s=AAAAAAAAAAAAAAAAAAAAAA")
             |> json_response(403)
    end
  end
end
