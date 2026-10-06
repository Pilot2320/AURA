{:ok, _} = Auth.MailBox.start_link()
ExUnit.start()
Ecto.Adapters.SQL.Sandbox.mode(Auth.Repo, :manual)
