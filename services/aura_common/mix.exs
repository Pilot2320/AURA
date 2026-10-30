defmodule AuraCommon.MixProject do
  use Mix.Project

  def project do
    [
      app: :aura_common,
      version: "0.1.0",
      elixir: "~> 1.15",
      start_permanent: Mix.env() == :prod,
      deps: deps()
    ]
  end

  def application do
    [extra_applications: [:logger, :crypto]]
  end

  defp deps do
    [
      {:phoenix, "~> 1.8.5"},
      {:ecto, "~> 3.13"},
      {:jason, "~> 1.2"},
      {:joken, "~> 2.6"},
      {:gnat, "~> 1.11"},
      {:plug, "~> 1.16"},
      {:req, "~> 0.5"}
    ]
  end
end
