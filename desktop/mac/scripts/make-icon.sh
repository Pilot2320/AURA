#!/bin/bash
# Рисует иконку из эмблемы: полный квадрат для Dock (macOS сам скругляет) и значок меню.
set -euo pipefail
cd "$(dirname "$0")/.."
PACK=packaging
ICONSET="$PACK/AppIcon.iconset"
mkdir -p "$ICONSET" "$PACK/../windows/Aura/Assets" 2>/dev/null || true
WIN_ASSETS="../windows/Aura/Assets"
mkdir -p "$WIN_ASSETS"

render() {
  local svg="$1" size="$2" out="$3"
  local tmp
  tmp="$(mktemp -d)"
  qlmanage -t -s "$size" -o "$tmp" "$svg" >/dev/null
  mv "$tmp"/*.png "$out"
  rm -rf "$tmp"
}

render "$PACK/icon.svg" 1024 "$PACK/icon-1024.png"
render "$PACK/menu.svg" 64 "$PACK/MenuIcon.png"

sips -z 16 16 "$PACK/icon-1024.png" --out "$ICONSET/icon_16x16.png" >/dev/null
sips -z 32 32 "$PACK/icon-1024.png" --out "$ICONSET/icon_16x16@2x.png" >/dev/null
sips -z 32 32 "$PACK/icon-1024.png" --out "$ICONSET/icon_32x32.png" >/dev/null
sips -z 64 64 "$PACK/icon-1024.png" --out "$ICONSET/icon_32x32@2x.png" >/dev/null
sips -z 128 128 "$PACK/icon-1024.png" --out "$ICONSET/icon_128x128.png" >/dev/null
sips -z 256 256 "$PACK/icon-1024.png" --out "$ICONSET/icon_128x128@2x.png" >/dev/null
sips -z 256 256 "$PACK/icon-1024.png" --out "$ICONSET/icon_256x256.png" >/dev/null
sips -z 512 512 "$PACK/icon-1024.png" --out "$ICONSET/icon_256x256@2x.png" >/dev/null
sips -z 512 512 "$PACK/icon-1024.png" --out "$ICONSET/icon_512x512.png" >/dev/null
cp "$PACK/icon-1024.png" "$ICONSET/icon_512x512@2x.png"
iconutil -c icns "$ICONSET" -o "$PACK/AppIcon.icns"

python3 - "$PACK/icon-1024.png" "$WIN_ASSETS/aura.ico" <<'PY'
import struct, sys, zlib
from pathlib import Path
png = Path(sys.argv[1]).read_bytes()
# Vista ICO: одна запись со встроенным PNG. Windows масштабирует её сама.
header = struct.pack("<HHH", 0, 1, 1)
entry = struct.pack("<BBBBHHII", 0, 0, 0, 0, 1, 32, len(png), 22)
Path(sys.argv[2]).write_bytes(header + entry + png)
PY

echo "Иконка: $PACK/AppIcon.icns"
