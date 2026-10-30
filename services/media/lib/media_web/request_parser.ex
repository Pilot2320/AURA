defmodule MediaWeb.RequestParser do
  def init(opts), do: opts

  def call(conn, _) do
    max_body =
      if conn.assigns[:upload_size], do: conn.assigns.upload_size + 1_048_576, else: 1_048_576

    opts =
      Plug.Parsers.init(
        parsers: [:urlencoded, :multipart, :json],
        pass: ["*/*"],
        body_reader: {MediaWeb.CacheBodyReader, :read_body, []},
        json_decoder: Phoenix.json_library(),
        length: max_body,
        read_timeout: 15_000
      )

    Plug.Parsers.call(conn, opts)
  end
end
