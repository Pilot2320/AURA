defmodule MediaWeb.Plugs.UploadGuard do
  import Plug.Conn
  def init(opts), do: opts

  def call(%{method: "POST", request_path: "/media/uploads"} = conn, _) do
    conn = MediaWeb.Plugs.RequireAuth.call(conn, [])

    if conn.halted do
      conn
    else
      size =
        case get_req_header(conn, "x-upload-size") do
          [] ->
            Media.UploadBudget.max_file()

          [raw] ->
            case Integer.parse(raw) do
              {n, ""} -> n
              _ -> -1
            end

          _ ->
            -1
        end

      content_length =
        case get_req_header(conn, "content-length") do
          [raw] ->
            case Integer.parse(raw) do
              {n, ""} -> n
              _ -> -1
            end

          _ ->
            0
        end

      if size <= 0 or size > Media.UploadBudget.max_file() or content_length > size + 1_048_576 do
        conn |> AuraCommon.Error.fallback({:error, :upload_size}) |> halt()
      else
        case Media.UploadBudget.reserve(conn.assigns.current_user_id, size) do
          {:ok, id} ->
            :ok = Media.UploadWatchdog.watch(self(), id)

            conn
            |> assign(:upload_reservation, id)
            |> assign(:upload_size, size)
            |> register_before_send(fn conn ->
              Media.UploadBudget.release(id)
              Media.UploadWatchdog.finish(id)
              conn
            end)

          {:error, reason} ->
            conn |> AuraCommon.Error.fallback({:error, reason}) |> halt()
        end
      end
    end
  end

  def call(conn, _), do: conn
end
