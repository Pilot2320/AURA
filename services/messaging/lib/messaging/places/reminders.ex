defmodule Messaging.Places.Reminders do
  use GenServer
  import Ecto.Query
  alias Messaging.Places.Place
  alias Messaging.Repo
  require Logger

  def start_link(opts), do: GenServer.start_link(__MODULE__, opts, name: __MODULE__)
  @impl true
  def init(_), do: {:ok, nil, {:continue, :schedule}}
  @impl true
  def handle_continue(:schedule, state) do
    Process.send_after(self(), :tick, 60_000)
    {:noreply, state}
  end

  @impl true
  def handle_info(:tick, state) do
    try do
      deliver(DateTime.utc_now())
    rescue
      error -> Logger.error("Place reminders failed: #{Exception.message(error)}")
    end

    Process.send_after(self(), :tick, 60_000)
    {:noreply, state}
  end

  def deliver(now) do
    until = DateTime.add(now, 7200, :second)

    from(p in Place,
      where: p.status == "planned" and p.planned_at > ^now and p.planned_at <= ^until
    )
    |> Repo.all()
    |> Enum.each(fn place ->
      minutes = if DateTime.diff(place.planned_at, now) <= 900, do: 15, else: 120

      {claimed, _} =
        Repo.insert_all(
          "place_reminders",
          [
            %{
              place_id: Ecto.UUID.dump!(place.id),
              planned_at: place.planned_at,
              minutes: minutes
            }
          ],
          on_conflict: :nothing,
          conflict_target: [:place_id, :planned_at, :minutes]
        )

      if claimed == 1 do
        channel = Repo.get!(Messaging.Directory.Channel, place.chat_id)
        users = recipients(place.chat_id)

        for user <- users do
          MessagingWeb.Endpoint.broadcast!("user:" <> user, "place:reminder", %{
            place: Messaging.Places.present(place),
            minutes: minutes,
            guildId: channel.guild_id,
            dmUserId: if(channel.kind == "dm", do: Enum.find(users, &(&1 != user)), else: nil)
          })
        end
      end
    end)
  end

  defp recipients(chat_id) do
    case Repo.get(Messaging.Directory.Channel, chat_id) do
      %{kind: "dm"} ->
        case Repo.get_by(Messaging.Chat.DirectChannel, channel_id: chat_id) do
          nil -> []
          dm -> [dm.user_a, dm.user_b]
        end

      %{kind: "text", guild_id: guild} ->
        Repo.all(
          from m in Messaging.Directory.GuildMember,
            where: m.guild_id == ^guild,
            select: m.user_id
        )

      _ ->
        []
    end
  end
end
