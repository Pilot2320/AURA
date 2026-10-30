defmodule Core.Auth.Jwks do
  use JokenJwks.DefaultStrategyTemplate

  def init_opts(opts) do
    Keyword.merge(opts,
      jwks_url: Application.fetch_env!(:core, :jwks_url),
      first_fetch_sync: true
    )
  end
end

defmodule Core.Auth.Token do
  use Joken.Config

  add_hook(JokenJwks, strategy: Core.Auth.Jwks)

  @impl true
  def token_config, do: default_claims(iss: "aura-auth", aud: "aura")
end

defmodule Core.Auth do
  require Logger

  def verify(token) do
    result =
      case Application.get_env(:core, :jwt_test_pem) do
        nil ->
          Core.Auth.Token.verify_and_validate(token)

        pem ->
          Joken.verify_and_validate(
            Core.Auth.Token.token_config(),
            token,
            Joken.Signer.create("RS256", %{"pem" => pem})
          )
      end

    case result do
      {:ok, %{"sub" => user_id} = claims} ->
        with :ok <- AuraCommon.AccessSession.check(:core, claims),
             do:
               {:ok,
                %{
                  user_id: user_id,
                  nickname: claims["nickname"],
                  session_id: claims["sid"],
                  expires_at: claims["exp"]
                }}

      other ->
        Logger.warning("jwt verify failed: #{inspect(other)}")
        other
    end
  end
end
