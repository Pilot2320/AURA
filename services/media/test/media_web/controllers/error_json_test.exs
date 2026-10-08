defmodule MediaWeb.ErrorJSONTest do
  use MediaWeb.ConnCase, async: true

  test "renders 404" do
    assert MediaWeb.ErrorJSON.render("404.json", %{}) == %{
             error: %{code: "error", message: "Not Found"}
           }
  end

  test "renders 500" do
    assert MediaWeb.ErrorJSON.render("500.json", %{}) ==
             %{error: %{code: "error", message: "Internal Server Error"}}
  end
end
