defmodule Core.ShopPermissions do
  @moduledoc "Four explicit UUIDs, DEV membership and persistent authoritative email pins."
  import Core.EconomyDB

  def allowed?(user) do
    with true <- Core.Team.member?(user),
         {:ok, ids} when is_list(ids) <-
           Jason.decode(Application.get_env(:core, :shop_admin_ids_json, "[]")),
         true <- length(ids) in 1..4 and length(Enum.uniq(ids)) == length(ids),
         true <- Enum.all?(ids, &match?({:ok, _}, Ecto.UUID.cast(&1))),
         true <- user in ids,
         {:ok, %{"email" => email, "verified" => true, "banned" => false}} <-
           Core.EconomyIdentity.fetch(user),
         true <- is_binary(email) do
      hash = :crypto.hash(:sha256, String.downcase(String.trim(email))) |> Base.encode16()

      case transaction(fn ->
             query(
               "INSERT INTO shop_admin_pins(user_id,email_hash) VALUES($1,$2) ON CONFLICT DO NOTHING",
               [uuid(user), hash]
             )

             one("SELECT email_hash FROM shop_admin_pins WHERE user_id=$1", [uuid(user)])[
               "email_hash"
             ] == hash
           end) do
        {:ok, allowed} -> allowed
        _ -> false
      end
    else
      _ -> false
    end
  end
end
