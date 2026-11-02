defmodule Media.UpstreamStub do
  @behaviour Plug
  def init(opts), do: opts

  def call(conn, opts),
    do: Plug.Conn.send_resp(conn, Keyword.fetch!(opts, :status), Keyword.get(opts, :body, "{}"))
end
