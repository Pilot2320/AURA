defmodule MessagingWeb.ConnCase do
  @moduledoc """
  This module defines the test case to be used by
  tests that require setting up a connection.

  Such tests rely on `Phoenix.ConnTest` and also
  import other functionality to make it easier
  to build common data structures and query the data layer.

  Finally, if the test case interacts with the database,
  we enable the SQL sandbox, so changes done to the database
  are reverted at the end of every test. If you are using
  PostgreSQL, you can even run database tests asynchronously
  by setting `use MessagingWeb.ConnCase, async: true`, although
  this option is not recommended for other databases.
  """

  use ExUnit.CaseTemplate

  using do
    quote do
      # The default endpoint for testing
      @endpoint MessagingWeb.Endpoint

      use MessagingWeb, :verified_routes

      # Import conveniences for testing with connections
      import Plug.Conn
      import Phoenix.ConnTest
      import MessagingWeb.ConnCase

      def authed(conn, user_id, nickname \\ "tester") do
        signer =
          Joken.Signer.create("RS256", %{
            "pem" => Application.fetch_env!(:messaging, :jwt_test_pem)
          })

        {:ok, token, _} =
          Joken.generate_and_sign(
            Messaging.Auth.Token.token_config(),
            %{"sub" => user_id, "nickname" => nickname},
            signer
          )

        Plug.Conn.put_req_header(conn, "authorization", "Bearer " <> token)
      end
    end
  end

  setup tags do
    Messaging.DataCase.setup_sandbox(tags)
    {:ok, conn: Phoenix.ConnTest.build_conn()}
  end
end
