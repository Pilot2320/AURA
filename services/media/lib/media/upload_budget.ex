defmodule Media.UploadBudget do
  import Ecto.Query
  alias Media.Repo
  @max_file 100_000_000

  def day(now \\ DateTime.utc_now()),
    do: now |> DateTime.add(3 * 3600, :second) |> DateTime.to_date()

  def limit, do: Application.get_env(:media, :upload_daily_bytes, 500 * 1024 * 1024)
  def max_file, do: @max_file

  def reserve(user, bytes, now \\ DateTime.utc_now())

  def reserve(user, bytes, now) when is_integer(bytes) and bytes > 0 and bytes <= @max_file do
    free = Media.DiskSpace.available()

    Repo.transaction(fn ->
      Ecto.Adapters.SQL.query!(Repo, "SELECT pg_advisory_xact_lock(42650013)", [])
      today = day(now)
      expired = DateTime.add(now, -130, :second)

      Repo.delete_all(
        from r in "upload_reservations", where: r.state == "reserved" and r.inserted_at < ^expired
      )

      pending = from r in "upload_reservations", where: r.state == "reserved"
      active = Repo.aggregate(pending, :count)

      mine =
        Repo.aggregate(from(r in pending, where: r.user_id == ^Ecto.UUID.dump!(user)), :count)

      used =
        Repo.one(
          from r in "upload_reservations",
            where: r.user_id == ^Ecto.UUID.dump!(user) and r.day == ^today,
            select: fragment("COALESCE(SUM(?), 0)::bigint", r.bytes)
        )

      stored = Repo.aggregate(Media.Files.File, :sum, :size_bytes) || 0

      reserved =
        Repo.one(from r in pending, select: fragment("COALESCE(SUM(?), 0)::bigint", r.bytes))

      total_limit = Application.get_env(:media, :upload_storage_bytes, 10 * 1024 * 1024 * 1024)

      cond do
        free != :infinity and free < 1_073_741_824 + 2 * (reserved + bytes) ->
          Repo.rollback(:storage_full)

        active >= Application.get_env(:media, :upload_parallel_total, 8) ->
          Repo.rollback(:upload_busy)

        mine >= Application.get_env(:media, :upload_parallel_user, 2) ->
          Repo.rollback(:upload_busy)

        used + bytes > limit() ->
          Repo.rollback(:upload_quota)

        stored + reserved + bytes > total_limit ->
          Repo.rollback(:storage_full)

        true ->
          id = Ecto.UUID.generate()

          Repo.insert_all("upload_reservations", [
            %{
              id: Ecto.UUID.dump!(id),
              user_id: Ecto.UUID.dump!(user),
              day: today,
              bytes: bytes,
              state: "reserved",
              inserted_at: DateTime.truncate(now, :microsecond)
            }
          ])

          id
      end
    end)
  end

  def reserve(_, _, _), do: {:error, :upload_size}

  def commit(id, user, bytes) do
    Ecto.Adapters.SQL.query!(Repo, "SELECT pg_advisory_xact_lock(42650013)", [])
    # Called in the same transaction as the file row; the reservation is not charged twice.
    q =
      from r in "upload_reservations",
        where:
          r.id == ^Ecto.UUID.dump!(id) and
            r.user_id == ^Ecto.UUID.dump!(user) and r.state == "reserved" and r.bytes >= ^bytes

    case Repo.update_all(q, set: [state: "complete", bytes: bytes]) do
      {1, _} -> :ok
      _ -> Repo.rollback(:upload_quota)
    end
  end

  def release(id) do
    from(r in "upload_reservations",
      where: r.id == ^Ecto.UUID.dump!(id) and r.state == "reserved"
    )
    |> Repo.delete_all()

    :ok
  end
end
