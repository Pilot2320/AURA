defmodule Auth.Keys do
  @moduledoc "RS256-ключ подписи access-токена и JWKS."

  def load! do
    path = Application.fetch_env!(:auth, :jwt_private_key_path)
    pem = File.read!(path)
    jwk = JOSE.JWK.from_pem(pem)
    kid = jwk |> JOSE.JWK.to_public() |> JOSE.JWK.thumbprint()
    signer = Joken.Signer.create("RS256", %{"pem" => pem}, %{"kid" => kid})
    {_, public} = jwk |> JOSE.JWK.to_public() |> JOSE.JWK.to_map()
    jwks = %{keys: [Map.merge(public, %{"kid" => kid, "use" => "sig", "alg" => "RS256"})]}
    :persistent_term.put({__MODULE__, :signer}, signer)
    :persistent_term.put({__MODULE__, :jwks}, jwks)
    :ok
  end

  def signer, do: :persistent_term.get({__MODULE__, :signer})
  def jwks, do: :persistent_term.get({__MODULE__, :jwks})
end
