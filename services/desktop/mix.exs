defmodule Desktop.MixProject do
  use Mix.Project

  def project do
    [
      app: :desktop,
      version: "0.1.0",
      elixir: "~> 1.15",
      start_permanent: Mix.env() == :prod,
      deps: deps()
    ]
  end

  def application do
    [
      mod: {Desktop.Application, []},
      extra_applications: [:logger, :runtime_tools]
    ]
  end

  defp deps do
    [
      {:phoenix, "~> 1.8.5"},
      {:bandit, "~> 1.14.1"},
      {:jason, "~> 1.2"},
      {:aura_common, path: "../aura_common"}
    ]
  end
end
