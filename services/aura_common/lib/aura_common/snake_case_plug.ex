defmodule AuraCommon.SnakeCasePlug do
  @moduledoc false
  @behaviour Plug

  def init(opts), do: opts

  def call(conn, _opts), do: %{conn | params: AuraCommon.Params.snake(conn.params)}
end
