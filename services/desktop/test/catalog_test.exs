defmodule Desktop.CatalogTest do
  use ExUnit.Case, async: true

  setup do
    dir = Path.join(System.tmp_dir!(), "aura-desktop-#{System.unique_integer([:positive])}")
    File.mkdir_p!(dir)
    on_exit(fn -> File.rm_rf!(dir) end)
    %{dir: dir}
  end

  test "dmg без архитектуры — установщик Mac, exe — Windows", %{dir: dir} do
    File.touch!(Path.join(dir, "AURA-1.0.0.dmg"))
    File.touch!(Path.join(dir, "AURA-1.0.0.pkg"))
    File.touch!(Path.join(dir, "AURA-1.0.0-win-x64-setup.exe"))
    File.write!(Path.join(dir, "notes.txt"), "сборка\n")

    assert Desktop.Catalog.notes(dir) == "сборка"
    assert %{filename: "AURA-1.0.0.dmg"} = Desktop.Catalog.installer(:mac, dir)

    assert %{filename: "AURA-1.0.0-win-x64-setup.exe"} =
             Desktop.Catalog.latest("windows-x64", dir)

    assert %{filename: "AURA-1.0.0.dmg"} = Desktop.Catalog.latest("darwin-arm64", dir)
  end

  test "более новый zip важнее установщика той же платформы", %{dir: dir} do
    File.touch!(Path.join(dir, "AURA-1.0.0-win-x64-setup.exe"))
    File.touch!(Path.join(dir, "AURA-1.0.1-win-x64.zip"))

    release = Desktop.Catalog.latest("windows-x64", dir)
    assert release.version == "1.0.1"
    assert release.kind == :archive
    assert Desktop.Catalog.installer(:windows, dir).filename == "AURA-1.0.1-win-x64.zip"
  end

  test "обновление берёт zip, сайт — dmg и exe той же версии", %{dir: dir} do
    File.touch!(Path.join(dir, "AURA-1.0.0.dmg"))
    File.touch!(Path.join(dir, "AURA-1.0.0-win-x64-setup.exe"))
    File.touch!(Path.join(dir, "AURA-1.0.0-mac-arm64.zip"))
    File.touch!(Path.join(dir, "AURA-1.0.0-win-x64.zip"))

    assert Desktop.Catalog.archive("darwin-arm64", dir).filename == "AURA-1.0.0-mac-arm64.zip"
    assert Desktop.Catalog.archive("darwin-x64", dir) == nil
    assert Desktop.Catalog.archive("windows-x64", dir).filename == "AURA-1.0.0-win-x64.zip"
    assert Desktop.Catalog.installer(:mac, dir).filename == "AURA-1.0.0.dmg"
    assert Desktop.Catalog.installer(:windows, dir).filename == "AURA-1.0.0-win-x64-setup.exe"
  end

  test "чужие имена и выход из каталога не отдаются", %{dir: dir} do
    File.touch!(Path.join(dir, "AURA-1.0.0.dmg"))
    assert Desktop.Catalog.file("AURA-1.0.0.dmg", dir)
    refute Desktop.Catalog.file("../secret", dir)
    refute Desktop.Catalog.file("notes.txt", dir)
  end
end
