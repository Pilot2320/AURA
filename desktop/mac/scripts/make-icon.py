#!/usr/bin/env python3
"""Рисует иконку AURA: тёмный скруглённый квадрат и фиолетовый знак."""
import struct
import subprocess
import zlib
from pathlib import Path

SIZE = 1024
BG = (7, 6, 14, 255)
MARK = (139, 92, 255, 255)
WHITE = (255, 255, 255, 255)


def pixel(x: int, y: int) -> tuple[int, int, int, int]:
    radius = 225
    inside = True
    for cx, cy in ((radius, radius), (SIZE - radius, radius), (radius, SIZE - radius), (SIZE - radius, SIZE - radius)):
        dx, dy = x - cx, y - cy
        if (x < radius or x >= SIZE - radius) and (y < radius or y >= SIZE - radius) and dx * dx + dy * dy > radius * radius:
            inside = False
    if not inside:
        return (0, 0, 0, 0)
    # Клинок вниз и два крыла.
    cx = SIZE / 2
    if abs(x - cx) < 28 and 430 < y < 820:
        return WHITE
    if 300 < y < 470:
        wing = abs(x - cx)
        span = 70 + (y - 300) * 1.15
        if 40 < wing < span and abs(wing - span * 0.55) < 36:
            return MARK if y < 390 else WHITE
    return BG


def png(size: int, scale: int) -> bytes:
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            rows.extend(pixel(x * scale + scale // 2, y * scale + scale // 2))
    raw = zlib.compress(bytes(rows), 9)

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", raw) + chunk(b"IEND", b"")


def ico(png_bytes: bytes) -> bytes:
    header = struct.pack("<HHH", 0, 1, 1)
    entry = struct.pack("<BBBBHHII", 0, 0, 0, 0, 1, 32, len(png_bytes), 22)
    return header + entry + png_bytes


def main() -> None:
    root = Path(__file__).resolve().parents[2]
    mac_dir = root / "mac" / "packaging"
    win_dir = root / "windows" / "Aura" / "Assets"
    mac_dir.mkdir(parents=True, exist_ok=True)
    win_dir.mkdir(parents=True, exist_ok=True)
    image = png(256, 4)
    (mac_dir / "icon-256.png").write_bytes(image)
    (win_dir / "aura.ico").write_bytes(ico(image))
    iconset = mac_dir / "AppIcon.iconset"
    iconset.mkdir(exist_ok=True)
    (iconset / "icon_256x256.png").write_bytes(image)
    (iconset / "icon_128x128.png").write_bytes(png(128, 8))
    try:
        subprocess.run(["iconutil", "-c", "icns", str(iconset), "-o", str(mac_dir / "AppIcon.icns")], check=True)
    except (OSError, subprocess.CalledProcessError):
        pass


if __name__ == "__main__":
    main()
