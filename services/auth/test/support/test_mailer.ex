defmodule Auth.TestMailer do
  use Swoosh.Adapter

  def deliver(email, _config) do
    Auth.MailBox.push(email)
    {:ok, %{}}
  end
end

defmodule Auth.MailBox do
  use GenServer

  def start_link, do: GenServer.start_link(__MODULE__, [], name: __MODULE__)
  def push(email), do: GenServer.cast(__MODULE__, {:push, email})

  def latest_to(address) do
    GenServer.call(__MODULE__, {:latest, address})
  end

  @impl true
  def init(_), do: {:ok, []}

  @impl true
  def handle_cast({:push, email}, emails), do: {:noreply, [email | emails]}

  @impl true
  def handle_call({:latest, address}, _from, emails) do
    found =
      Enum.find(emails, fn email ->
        Enum.any?(email.to, fn {_name, addr} -> addr == address end)
      end)

    {:reply, found, emails}
  end
end
