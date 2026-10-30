defmodule Messaging.Auth.Jwks do
  use JokenJwks.DefaultStrategyTemplate

  def init_opts(opts) do
    Keyword.merge(opts,
      jwks_url: Application.fetch_env!(:messaging, :jwks_url),
      first_fetch_sync: true
    )
  end
end

defmodule Messaging.Auth.Token do
  use Joken.Config

  add_hook(JokenJwks, strategy: Messaging.Auth.Jwks)

  @impl true
  def token_config, do: default_claims(iss: "aura-auth", aud: "aura")
end

defmodule Messaging.Auth do
  def verify(token) do
    result =
      case Application.get_env(:messaging, :jwt_test_pem) do
        nil ->
          Messaging.Auth.Token.verify_and_validate(token)

        pem ->
          Joken.verify_and_validate(
            Messaging.Auth.Token.token_config(),
            token,
            Joken.Signer.create("RS256", %{"pem" => pem})
          )
      end

    with {:ok, %{"sub" => user_id} = claims} <- result,
         :ok <- AuraCommon.AccessSession.check(:messaging, claims) do
      {:ok,
       %{
         user_id: user_id,
         nickname: claims["nickname"],
         session_id: claims["sid"],
         expires_at: claims["exp"]
       }}
    end
  end
end
