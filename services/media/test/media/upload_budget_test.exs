defmodule Media.UploadBudgetTest do
  use MediaWeb.ConnCase, async: false
  alias Media.Repo
  alias Media.UploadBudget
  import Ecto.Query

  test "500 МиБ в сутки и сброс в полночь Москвы" do
    user = Ecto.UUID.generate()
    now = ~U[2026-10-30 20:59:59Z]
    assert UploadBudget.day(now) == ~D[2026-10-30]
    assert UploadBudget.day(DateTime.add(now, 1)) == ~D[2026-10-31]

    for _ <- 1..5 do
      {:ok, id} = UploadBudget.reserve(user, 100_000_000, now)
      Repo.transaction(fn -> UploadBudget.commit(id, user, 100_000_000) end)
    end

    remaining = 500 * 1024 * 1024 - 500_000_000
    assert {:error, :upload_quota} = UploadBudget.reserve(user, remaining + 1, now)
    {:ok, id} = UploadBudget.reserve(user, remaining, now)
    Repo.transaction(fn -> UploadBudget.commit(id, user, remaining) end)
    assert {:error, :upload_quota} = UploadBudget.reserve(user, 1, now)
    assert {:ok, _} = UploadBudget.reserve(user, 1, DateTime.add(now, 1))
  end

  test "резерв ограничивает параллельные загрузки и освобождается после отказа" do
    user = Ecto.UUID.generate()
    {:ok, first} = UploadBudget.reserve(user, 100_000_000)
    assert {:ok, _} = UploadBudget.reserve(user, 100_000_000)
    assert {:error, :upload_busy} = UploadBudget.reserve(user, 1)
    UploadBudget.release(first)
    assert {:ok, _} = UploadBudget.reserve(user, 100_000_000)
  end

  test "авторизация до разбора тела; подмена MIME и размера не расходует квоту", %{conn: conn} do
    assert json_response(
             post(
               put_req_header(conn, "content-type", "application/json"),
               "/media/uploads",
               "invalid-json"
             ),
             401
           )

    conn = authed(build_conn(), Ecto.UUID.generate()) |> put_req_header("x-upload-size", "1")
    path = Path.join(System.tmp_dir!(), Ecto.UUID.generate())
    File.write!(path, <<137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0>>)
    on_exit(fn -> File.rm(path) end)
    upload = %Plug.Upload{path: path, filename: "x.png", content_type: "image/png"}
    result = post(conn, "/media/uploads", %{file: upload}) |> json_response(429)
    refute Jason.encode!(result) =~ "524288000"
    assert Repo.aggregate(from(r in "upload_reservations"), :count) == 0
    File.write!(path, "<html>fake</html>")

    assert json_response(
             post(put_req_header(conn, "x-upload-size", "100"), "/media/uploads", %{file: upload}),
             422
           )

    assert Repo.aggregate(Media.Files.File, :count) == 0
  end
end
