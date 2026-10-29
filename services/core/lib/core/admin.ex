defmodule Core.Admin do
  @moduledoc """
  Модерация для разработчиков AURA (#41): найти игрока по точному нику, забанить, снять бан, удалить аккаунт.
  Права — только `Core.Team.member?/1` (AURA_TEAM на сервере), проверяет CoreWeb.Plugs.RequireTeam. Разработчика
  нельзя забанить или удалить отсюда, себя — тоже. Каждое действие пишется в журнал admin_actions.
  """

  import Ecto.Query
  alias Core.Accounts.Profile
  alias Core.Admin.Action
  alias Core.Guilds.{Guild, Membership}
  alias Core.Repo

  @actions ~w(ban unban delete)

  @doc "Игрок по точному нику и его бан"
  def find(nickname) when is_binary(nickname) do
    with {:ok, profile} <- Core.Accounts.find_by_nickname(nickname),
         {:ok, ban} <- Core.AuthClient.ban_status(profile.id) do
      {:ok, profile, ban}
    end
  end

  def find(_), do: {:error, :not_found}

  def ban(actor_id, target_id, params) do
    with {:ok, profile} <- target(actor_id, target_id),
         {:ok, reason, until} <- validate(params),
         {:ok, ban} <- Core.AuthClient.ban(target_id, reason, until && DateTime.to_iso8601(until)) do
      # Сразу и здесь, не дожидаясь события из auth
      AuraCommon.Banned.put(target_id, until)
      log(actor_id, profile, "ban", reason, until)
      {:ok, profile, ban}
    end
  end

  def unban(actor_id, target_id) do
    with {:ok, profile} <- target(actor_id, target_id),
         {:ok, ban} <- Core.AuthClient.unban(target_id) do
      AuraCommon.Banned.delete(target_id)
      log(actor_id, profile, "unban", nil, nil)
      {:ok, profile, ban}
    end
  end

  @doc """
  Удаление аккаунта без пароля — как DELETE /users/me. Кланы, где игрок капитан, переходят старшему офицеру,
  а без офицеров удаляются
  """
  def delete(actor_id, target_id, reason) do
    with {:ok, profile} <- target(actor_id, target_id),
         {:ok, reason} <- validate_reason(reason) do
      hand_over_guilds(target_id)

      with :ok <- Core.Accounts.delete_account(target_id) do
        log(actor_id, profile, "delete", reason, nil)
        :ok
      end
    end
  end

  @doc "Последние записи журнала, новые сверху"
  def actions(limit \\ 50) do
    rows =
      from(a in Action, order_by: [desc: a.inserted_at], limit: ^limit)
      |> Repo.all()

    actors =
      from(p in Profile, where: p.id in ^Enum.uniq(Enum.map(rows, & &1.actor_id)))
      |> Repo.all()
      |> Map.new(&{&1.id, &1.nickname})

    Enum.map(rows, &{&1, actors[&1.actor_id]})
  end

  # Цель — существующий игрок, не я и не из команды
  defp target(actor_id, target_id) do
    cond do
      actor_id == target_id -> {:error, :forbidden}
      Core.Team.member?(target_id) -> {:error, :forbidden}
      true -> Core.Accounts.get_user(target_id)
    end
  end

  defp validate(params) do
    with {:ok, reason} <- validate_reason(params["reason"]),
         {:ok, until} <- validate_until(params["until"]) do
      {:ok, reason, until}
    end
  end

  defp validate_reason(value) when is_binary(value) do
    reason = String.trim(value)

    if reason != "" and String.length(reason) <= 500,
      do: {:ok, reason},
      else: invalid(:reason, "От 1 до 500 символов")
  end

  defp validate_reason(_), do: invalid(:reason, "От 1 до 500 символов")

  defp validate_until(nil), do: {:ok, nil}

  defp validate_until(value) when is_binary(value) do
    with {:ok, at, _} <- DateTime.from_iso8601(value),
         :gt <- DateTime.compare(at, DateTime.utc_now()) do
      # Браузер присылает миллисекунды (…:11.659Z), поле хранит микросекунды — точность приводим к 6 знакам
      {:ok, %{at | microsecond: {elem(at.microsecond, 0), 6}}}
    else
      _ -> invalid(:until, "Дата в будущем или null — навсегда")
    end
  end

  defp validate_until(_), do: invalid(:until, "Дата в будущем или null — навсегда")

  defp invalid(field, message) do
    {:error,
     {%{}, %{field => :string}}
     |> Ecto.Changeset.change()
     |> Ecto.Changeset.add_error(field, message)}
  end

  defp hand_over_guilds(user_id) do
    from(m in Membership,
      where: m.user_id == ^user_id and m.role == "captain",
      select: m.guild_id
    )
    |> Repo.all()
    |> Enum.each(fn guild_id ->
      officer =
        from(m in Membership,
          where: m.guild_id == ^guild_id and m.role == "officer" and m.user_id != ^user_id,
          order_by: [asc: m.inserted_at],
          limit: 1
        )
        |> Repo.one()

      if officer,
        do: Core.Guilds.hand_over(guild_id, user_id, officer),
        else: delete_guild(guild_id)
    end)
  end

  defp delete_guild(guild_id) do
    if guild = Repo.get(Guild, guild_id) do
      Repo.delete!(guild)
      Core.Events.publish("guild.deleted", %{guildId: guild_id})
    end
  end

  defp log(actor_id, profile, action, reason, until) when action in @actions do
    %Action{}
    |> Ecto.Changeset.change(%{
      actor_id: actor_id,
      target_id: profile.id,
      target_nickname: profile.nickname,
      action: action,
      reason: reason,
      until: until
    })
    |> Repo.insert!()
  end
end
