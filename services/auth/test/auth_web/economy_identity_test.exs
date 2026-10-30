defmodule AuthWeb.EconomyIdentityTest do
  use AuthWeb.ConnCase, async: true

  test "referral is fixed at email registration and survives verification" do
    code = :crypto.strong_rand_bytes(18) |> Base.url_encode64(padding: false)

    attrs = %{
      "email" => Ecto.UUID.generate() <> "@example.test",
      "nickname" => "ref_" <> String.slice(Ecto.UUID.generate(), 0, 8),
      "password" => "password1",
      "referral_code" => code
    }

    assert {:ok, challenge, verification} = Auth.Codes.start_register(attrs)
    assert challenge.referral_code == code
    assert {:ok, user, :registered} = Auth.Codes.verify(challenge.id, verification)
    assert user.referral_code == code and not is_nil(user.email_verified_at)
    guest = get(build_conn(), "/internal/users/#{user.id}/economy")
    assert guest.status in [401, 403]

    trusted =
      build_conn()
      |> put_req_header("x-internal-token", Application.fetch_env!(:auth, :internal_token))
      |> get("/internal/users/#{user.id}/economy")
      |> json_response(200)

    assert trusted["referralCode"] == code and trusted["verified"] == true
  end

  test "registration rejects oversized or malformed referral data" do
    attrs = %{
      "email" => "invalidref@example.test",
      "nickname" => "invalidref",
      "password" => "password1",
      "referral_code" => String.duplicate("x", 5000)
    }

    assert {:error, %Ecto.Changeset{valid?: false}} = Auth.Codes.start_register(attrs)
  end
end
