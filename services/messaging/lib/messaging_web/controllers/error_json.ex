defmodule MessagingWeb.ErrorJSON do
  def render(template, assigns), do: AuraCommon.Error.render(template, assigns)
end
