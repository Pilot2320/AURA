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

  def await_to(address, subject) do
    GenServer.call(__MODULE__, {:await, address, subject})
  end

  @impl true
  def init(_), do: {:ok, {[], []}}

  @impl true
  def handle_cast({:push, email}, {emails, waiting}) do
    {ready, waiting} =
      Enum.split_with(waiting, fn {_, address, subject} ->
        sent_to?(email, address) and email.subject == subject
      end)

    for {from, _, _} <- ready, do: GenServer.reply(from, email)
    {:noreply, {[email | emails], waiting}}
  end

  @impl true
  def handle_call({:latest, address}, _from, {emails, _} = state) do
    {:reply, Enum.find(emails, &sent_to?(&1, address)), state}
  end

  def handle_call({:await, address, subject}, from, {emails, waiting} = state) do
    case Enum.find(emails, &(sent_to?(&1, address) and &1.subject == subject)) do
      nil -> {:noreply, {emails, [{from, address, subject} | waiting]}}
      email -> {:reply, email, state}
    end
  end

  defp sent_to?(email, address), do: Enum.any?(email.to, fn {_, addr} -> addr == address end)
end
