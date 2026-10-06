defmodule AuthWeb.ErrorJSONTest do
  use AuthWeb.ConnCase, async: true

  test "renders 404" do
    assert AuthWeb.ErrorJSON.render("404.json", %{}) == %{
             error: %{code: "error", message: "Not Found"}
           }
  end

  test "renders 500" do
    assert AuthWeb.ErrorJSON.render("500.json", %{}) ==
             %{error: %{code: "error", message: "Internal Server Error"}}
  end
end
