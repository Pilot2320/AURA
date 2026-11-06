#!/bin/bash
# Собирает AURA.app и установочные файлы внутри desktop/mac/dist.
set -euo pipefail
cd "$(dirname "$0")/.."

APP_ONLY=false
if [[ "${1:-}" == --app-only ]]; then
  APP_ONLY=true
  shift
fi
if [[ $# != 0 ]]; then
  echo "Использование: $0 [--app-only]" >&2
  exit 2
fi

VERSION="$(tr -d '[:space:]' < ../VERSION)"
ARCHS="${AURA_ARCHS:-arm64 x86_64}"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

APP="$STAGE/AURA.app"
RESOURCES="$APP/Contents/Resources"
mkdir -p "$APP/Contents/MacOS" "$RESOURCES/Studio/assets" dist
BINARIES=()
UPDATE_ARCHS=()
for ARCH in $ARCHS; do
  case "$ARCH" in
    arm64) UPDATE_ARCHS+=(arm64) ;;
    x86_64) UPDATE_ARCHS+=(x64) ;;
    *) echo "Архитектура: $ARCH" >&2; exit 2 ;;
  esac
  BUILD=(swift build --build-system native -c release --arch "$ARCH" --scratch-path ".build/release-$ARCH")
  if [[ -n "${SWIFTPM_MODULECACHE_OVERRIDE:-}" ]]; then BUILD+=(--disable-sandbox); fi
  "${BUILD[@]}"
  BINARIES+=("$("${BUILD[@]}" --show-bin-path)/Aura")
done
if [[ ${#BINARIES[@]} == 1 ]]; then
  cp "${BINARIES[0]}" "$APP/Contents/MacOS/Aura"
else
  lipo -create "${BINARIES[@]}" -output "$APP/Contents/MacOS/Aura"
fi

sed "s/__VERSION__/$VERSION/g" packaging/Info.plist > "$APP/Contents/Info.plist"
cp ../bridge/aura-bridge.js packaging/AppIcon.icns "$RESOURCES/"
for NAME in camera.js diagnostics.js streaming-tools.js studio.html studio.js theme-sync.js voice-studio.js; do
  cp "../windows/Streaming/$NAME" "$RESOURCES/Studio/"
done
for NAME in audio-gate.js catalog.json effects.js studio.css; do
  cp "../windows/Streaming/assets/$NAME" "$RESOURCES/Studio/assets/"
done
cp Web/*.js "$RESOURCES/Studio/"
printf 'APPL????' > "$APP/Contents/PkgInfo"

# Apple Silicon requires an executable signature. Ad hoc uses no certificate.
codesign --force --sign - "$APP"
codesign --verify --strict "$APP"

if [[ "$APP_ONLY" == false ]]; then
  mkdir -p "$STAGE/update" "$STAGE/image"
  ditto "$APP" "$STAGE/update/Aura.app"
  ditto -c -k --norsrc --keepParent "$STAGE/update/Aura.app" "$STAGE/AURA-$VERSION-mac.zip"
  RELEASE_STEM="AURA-$VERSION"
  if [[ ${#UPDATE_ARCHS[@]} == 1 ]]; then RELEASE_STEM="$RELEASE_STEM-mac-${UPDATE_ARCHS[0]}"; fi
  ditto "$APP" "$STAGE/image/AURA.app"
  ln -s /Applications "$STAGE/image/Applications"
  hdiutil create -volname "AURA $VERSION" -srcfolder "$STAGE/image" -format UDZO "$STAGE/$RELEASE_STEM.dmg"
  mkdir -p "$STAGE/pkg"
  ditto "$APP" "$STAGE/pkg/AURA.app"
  pkgbuild --root "$STAGE/pkg" --identifier space.auraoff.desktop --version "$VERSION" \
    --install-location /Applications --scripts packaging/pkg-scripts "$STAGE/$RELEASE_STEM.pkg"
  for ARCH in "${UPDATE_ARCHS[@]}"; do
    cp "$STAGE/AURA-$VERSION-mac.zip" "dist/AURA-$VERSION-mac-$ARCH.zip"
  done
  mv "$STAGE/AURA-$VERSION-mac.zip" "$STAGE/$RELEASE_STEM.dmg" "$STAGE/$RELEASE_STEM.pkg" dist/
fi

rm -rf dist/AURA.app
mv "$APP" dist/AURA.app
echo "Приложение: $PWD/dist/AURA.app"
