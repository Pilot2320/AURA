defmodule AuthWeb.PasswordResetController do
  use AuthWeb, :controller

  action_fallback AuthWeb.FallbackController

  def request(conn, params) do
    with {:ok, challenge} <- Auth.PasswordReset.request(params["email"]) do
      conn |> put_resp_header("cache-control", "no-store") |> put_status(202) |> json(challenge)
    else
      {:error, :rate_limited} ->
        conn
        |> put_resp_header("retry-after", "600")
        |> AuraCommon.Error.fallback({:error, :rate_limited})

      error ->
        error
    end
  end

  def confirm(conn, params) do
    case Auth.PasswordReset.confirm(
           params["challenge_id"],
           params["code"],
           params["new_password"]
         ) do
      :ok ->
        send_resp(conn, 204, "")

      {:error, :invalid_code} ->
        AuraCommon.Error.send(conn, 422, "invalid_code", "Код неверен или уже недействителен", %{
          code: ["Проверьте код. Если пароль уже изменён, можно войти с новым паролем."]
        })

      {:error, :expired} ->
        AuraCommon.Error.send(conn, 422, "reset_code_expired", "Срок действия кода истёк", %{
          code: ["Запросите новый код"]
        })

      {:error, :reset_attempts_exhausted} ->
        AuraCommon.Error.send(
          conn,
          429,
          "reset_attempts_exhausted",
          "Лимит попыток исчерпан. Нужен новый код",
          %{code: ["Запросите новый код"]}
        )

      error ->
        error
    end
  end
end
