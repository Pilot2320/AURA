defmodule Auth.Token do
  use Joken.Config

  @impl true
  def token_config, do: default_claims(iss: "aura-auth", aud: "aura", default_exp: 15 * 60)

  def verify_access(token) when is_binary(token) do
    case verify_and_validate(token, Auth.Keys.signer()) do
      {:ok, claims} -> {:ok, claims}
      {:error, _reason} -> :error
    end
  end

  def issue(user, session_id) do
    extra = %{"sub" => user.id, "nickname" => user.nickname, "sid" => session_id}

    case generate_and_sign(extra, Auth.Keys.signer()) do
      {:ok, token, _claims} -> {:ok, token}
      {:error, reason} -> {:error, reason}
    end
  end
end
