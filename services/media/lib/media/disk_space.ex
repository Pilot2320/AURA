defmodule Media.DiskSpace do
  def available do
    if Application.get_env(:media, :check_upload_disk, true) do
      paths = [Application.fetch_env!(:media, :upload_dir), System.tmp_dir!()]

      values =
        Enum.map(paths, fn path ->
          case :disksup.get_disk_info(String.to_charlist(path)) do
            [{_, total, available, _}] when total > 0 -> available * 1024
            _ -> 0
          end
        end)

      Enum.min(values)
    else
      :infinity
    end
  end
end
