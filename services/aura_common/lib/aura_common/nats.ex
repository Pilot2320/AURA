defmodule AuraCommon.Nats do
  @moduledoc "Публикация событий в JetStream и создание потока AURA."

  require Logger

  def publish(conn, type, data) do
    body =
      Jason.encode!(%{
        eventId: Ecto.UUID.generate(),
        type: type,
        occurredAt: DateTime.utc_now() |> DateTime.truncate(:second),
        data: data
      })

    case safe(fn -> Gnat.request(conn, "aura." <> type, body, receive_timeout: 2_000) end) do
      {:ok, _} ->
        :ok

      {:error, reason} ->
        Logger.error("NATS: не удалось опубликовать #{type}: #{inspect(reason)}")
        {:error, reason}
    end
  end

  def ensure_stream(conn) do
    stream = %Gnat.Jetstream.API.Stream{
      name: "AURA",
      subjects: ["aura.>"],
      retention: :limits
    }

    case safe(fn -> Gnat.Jetstream.API.Stream.create(conn, stream) end) do
      {:ok, _} -> :ok
      {:error, reason} -> if already?(reason), do: :ok, else: {:error, reason}
    end
  end

  def ensure_consumer(conn, name) do
    consumer = %Gnat.Jetstream.API.Consumer{
      stream_name: "AURA",
      durable_name: name,
      ack_policy: :explicit,
      max_deliver: 10
    }

    case safe(fn -> Gnat.Jetstream.API.Consumer.create(conn, consumer) end) do
      {:ok, _} -> :ok
      {:error, reason} -> if already?(reason), do: :ok, else: {:error, reason}
    end
  end

  defp safe(fun) do
    try do
      fun.()
    catch
      :exit, reason -> {:error, reason}
    end
  end

  defp already?(reason) do
    text = inspect(reason)
    String.contains?(text, "already") or String.contains?(text, "exists")
  end
end
