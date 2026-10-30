defmodule MessagingWeb.StreamsChannel do
  use MessagingWeb, :channel
  @impl true
  def join("streams", _, socket), do: {:ok, socket}
end
