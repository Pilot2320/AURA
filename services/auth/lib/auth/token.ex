defmodule Auth.Token do
  use Joken.Config

  @impl true
  def token_config, do: default_claims(iss: "aura-auth", aud: "aura", default_exp: 15 * 60)

  def issue(user) do
    extra = %{"sub" => user.id, "nickname" => user.nickname}

    case generate_and_sign(extra, Auth.Keys.signer()) do
      {:ok, token, _claims} -> {:ok, token}
      {:error, reason} -> {:error, reason}
    end
  end
end
