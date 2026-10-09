#!/bin/bash
# Собирает Aura.app, кладёт его на рабочий стол и пакует в DMG.
set -euo pipefail
cd "$(dirname "$0")/.."
scripts/make-icon.sh
VERSION="$(tr -d '[:space:]' < ../VERSION)"
swift build -c release
APP="dist/Aura.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp .build/release/Aura "$APP/Contents/MacOS/Aura"
sed "s/__VERSION__/$VERSION/g" packaging/Info.plist > "$APP/Contents/Info.plist"
cp ../bridge/aura-bridge.js "$APP/Contents/Resources/aura-bridge.js"
cp ../bridge/offline.html "$APP/Contents/Resources/offline.html"
cp packaging/AppIcon.icns "$APP/Contents/Resources/AppIcon.icns"
printf 'APPL????' > "$APP/Contents/PkgInfo"
codesign --force --sign - --identifier space.auraoff.desktop "$APP"

DESKTOP="${HOME}/Desktop/AURA.app"
rm -rf "$DESKTOP"
cp -R "$APP" "$DESKTOP"
touch "$DESKTOP"
if [[ -x /System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister ]]; then
  /System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$DESKTOP"
fi

STAGE="$(mktemp -d)"
cp -R "$APP" "$STAGE/AURA.app"
ln -s /Applications "$STAGE/Applications"
hdiutil create -volname "AURA" -srcfolder "$STAGE" -ov -format UDZO "dist/AURA-${VERSION}.dmg" >/dev/null
rm -rf "$STAGE"

PKG_ROOT="$(mktemp -d)"
COPYFILE_DISABLE=1 cp -R "$APP" "$PKG_ROOT/AURA.app"
dot_clean -m "$PKG_ROOT" || true
chmod +x packaging/pkg-scripts/postinstall
pkgbuild \
  --root "$PKG_ROOT" \
  --identifier space.auraoff.desktop \
  --version "$VERSION" \
  --install-location /Applications \
  --scripts packaging/pkg-scripts \
  "dist/AURA-${VERSION}.pkg" >/dev/null
rm -rf "$PKG_ROOT"
echo "Приложение: $DESKTOP"
echo "Образ: dist/AURA-${VERSION}.dmg"
echo "Установщик: dist/AURA-${VERSION}.pkg"
