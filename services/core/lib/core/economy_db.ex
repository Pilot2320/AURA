defmodule Core.EconomyDB do
  @moduledoc false
  alias Core.Repo
  def query(sql, args \\ []), do: Ecto.Adapters.SQL.query!(Repo, sql, args)

  def rows(sql, args \\ []) do
    result = query(sql, args)
    Enum.map(result.rows, &Map.new(Enum.zip(result.columns, &1)))
  end

  def one(sql, args \\ []), do: rows(sql, args) |> List.first()

  def uuid(id) do
    case Ecto.UUID.dump(id) do
      {:ok, value} -> value
      _ -> Repo.rollback(:invalid_economy_request)
    end
  end

  def transaction(fun) do
    Repo.transaction(fn ->
      # Short, database-wide economic critical section. No network calls inside.
      query("SELECT pg_advisory_xact_lock(42650014)")
      fun.()
    end)
  end

  def check!(true, _reason), do: :ok
  def check!(_, reason), do: Repo.rollback(reason)
end
