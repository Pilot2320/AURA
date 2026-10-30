defmodule Core.PaidNickname do
  import Core.EconomyDB

  def rename(user, nickname, key) when is_binary(nickname) do
    with {:ok, _} <- Core.Economy.ensure(user) do
      Core.Economy.operation(user, key, {"nickname", nickname}, fn ->
        profile = Core.Repo.get!(Core.Accounts.Profile, user)
        check!(String.trim(nickname) != profile.nickname, :conflict)
        balance = Core.Economy.change!(user, -350, "nickname", key)

        case Core.Accounts.update_me(user, %{"nickname" => nickname}, :paid) do
          {:ok, saved} -> %{"balance" => balance, "user" => CoreWeb.UserJSON.data(saved)}
          {:error, reason} -> Core.Repo.rollback(reason)
        end
      end)
    end
  end

  def rename(_, _, _), do: {:error, :invalid_economy_request}
end
