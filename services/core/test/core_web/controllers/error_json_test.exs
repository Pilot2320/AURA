defmodule CoreWeb.ErrorJSONTest do
  use CoreWeb.ConnCase, async: true

  test "renders 404" do
    assert CoreWeb.ErrorJSON.render("404.json", %{}) == %{
             error: %{code: "error", message: "Not Found"}
           }
  end

  test "renders 500" do
    assert CoreWeb.ErrorJSON.render("500.json", %{}) ==
             %{error: %{code: "error", message: "Internal Server Error"}}
  end
end
