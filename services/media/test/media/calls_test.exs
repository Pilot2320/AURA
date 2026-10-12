defmodule Media.CallsTest do
  use ExUnit.Case, async: true

  test "первый участник лички звонит второму, пустая комната гасит звонок" do
    peers = ["a", "b"]
    channel = "channel"

    assert Media.Calls.plan(peers, [], ["a"], channel, nil) == [
             {:ringing, "b", channel, "a"}
           ]

    assert Media.Calls.plan(peers, ["a"], [], channel, nil) == [
             {:ended, "a", channel},
             {:ended, "b", channel}
           ]

    assert Media.Calls.plan(peers, ["a"], ["a", "b"], channel, nil) == []
    assert Media.Calls.plan(peers, [], ["a"], channel, "guild") == []
    assert Media.Calls.plan([], [], ["a"], channel, nil) == []
  end
end
