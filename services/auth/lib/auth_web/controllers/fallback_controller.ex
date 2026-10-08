defmodule AuthWeb.FallbackController do
  use AuthWeb, :controller

  def call(conn, reason), do: AuraCommon.Error.fallback(conn, reason)
end
