defmodule Media.FileType do
  def matches?(path, type) do
    File.open!(path, [:read, :binary], fn io ->
      matches(IO.binread(io, 32), type)
    end)
  end

  defp matches(<<0xFF, 0xD8, 0xFF, _::binary>>, "image/jpeg"), do: true
  defp matches(<<137, 80, 78, 71, 13, 10, 26, 10, _::binary>>, "image/png"), do: true

  defp matches(<<"GIF8", version, "a", _::binary>>, "image/gif") when version in [?7, ?9],
    do: true

  defp matches(<<"RIFF", _::binary-size(4), "WEBP", _::binary>>, "image/webp"), do: true

  defp matches(<<0x1A, 0x45, 0xDF, 0xA3, _::binary>>, type)
       when type in ["audio/webm", "video/webm"],
       do: true

  defp matches(<<_::binary-size(4), "ftyp", _::binary>>, type)
       when type in ["audio/mp4", "video/mp4", "video/quicktime"],
       do: true

  defp matches(<<"OggS", _::binary>>, "audio/ogg"), do: true
  defp matches(<<"ID3", _::binary>>, "audio/mpeg"), do: true
  defp matches(<<0xFF, second, _::binary>>, "audio/mpeg") when second >= 224, do: true
  defp matches(_, _), do: false
end
