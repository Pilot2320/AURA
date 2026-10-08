defmodule MessagingWeb.ErrorJSONTest do
  use MessagingWeb.ConnCase, async: true

  test "renders 404" do
    assert MessagingWeb.ErrorJSON.render("404.json", %{}) == %{
             error: %{code: "error", message: "Not Found"}
           }
  end

  test "renders 500" do
    assert MessagingWeb.ErrorJSON.render("500.json", %{}) ==
             %{error: %{code: "error", message: "Internal Server Error"}}
  end
end
