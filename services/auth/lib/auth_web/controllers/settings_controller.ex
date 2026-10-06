defmodule AuthWeb.SettingsController do
  use AuthWeb, :controller

  action_fallback AuthWeb.FallbackController

  def show(conn, _) do
    user = Auth.Accounts.get_user!(conn.assigns.user_id)
    json(conn, %{loginTwoFactor: user.login_two_factor})
  end

  def update(conn, %{"login_two_factor" => enabled}) when is_boolean(enabled) do
    with {:ok, user} <- Auth.Accounts.set_login_two_factor(conn.assigns.user_id, enabled) do
      json(conn, %{loginTwoFactor: user.login_two_factor})
    end
  end

  def update(conn, _) do
    AuraCommon.Error.send(conn, 422, "validation_failed", "Проверьте поля", %{
      loginTwoFactor: ["Нужно включить или выключить"]
    })
  end
end
