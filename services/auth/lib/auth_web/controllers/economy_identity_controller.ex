defmodule AuthWeb.EconomyIdentityController do
  use AuthWeb, :controller

  def show(conn, %{"id" => id}) do
    with {:ok, _} <- Ecto.UUID.cast(id),
         %Auth.Accounts.User{} = user <- Auth.Repo.get(Auth.Accounts.User, id) do
      json(conn, %{
        email: user.email,
        nickname: user.nickname,
        registeredAt: user.inserted_at,
        verified: not is_nil(user.email_verified_at),
        banned: Auth.Accounts.banned?(user),
        referralCode: user.referral_code
      })
    else
      _ -> send_resp(conn, 404, "")
    end
  end
end
