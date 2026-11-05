#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/home/pilot/AURA"
SECRETS_DIR="/home/pilot/aura-secrets"

echo "=== [$(date -u +'%Y-%m-%d %H:%M:%SZ')] Starting AURA deployment from main ==="

cd "$APP_DIR"

# 1. Pull latest code from origin/main
echo "==> Fetching origin/main..."
git fetch origin main
git reset --hard origin/main
echo "==> Checked out commit: $(git rev-parse --short HEAD) - $(git log -1 --pretty=%s)"

# 2. Ensure secrets symlinks
echo "==> Verifying secrets symlinks..."
mkdir -p "$SECRETS_DIR"
mkdir -p "$APP_DIR/infra/secrets"

if [ -f "$SECRETS_DIR/.env" ]; then
  if [ ! -L "$APP_DIR/infra/.env" ] || [ ! -e "$APP_DIR/infra/.env" ]; then
    ln -sf "$SECRETS_DIR/.env" "$APP_DIR/infra/.env"
    echo "Linked $SECRETS_DIR/.env -> $APP_DIR/infra/.env"
  fi
fi

if [ -f "$SECRETS_DIR/jwt.pem" ]; then
  if [ ! -L "$APP_DIR/infra/secrets/jwt.pem" ] || [ ! -e "$APP_DIR/infra/secrets/jwt.pem" ]; then
    ln -sf "$SECRETS_DIR/jwt.pem" "$APP_DIR/infra/secrets/jwt.pem"
    echo "Linked $SECRETS_DIR/jwt.pem -> $APP_DIR/infra/secrets/jwt.pem"
  fi
fi

# 3. Build only application services
echo "==> Building application containers..."
docker compose -p infra -f infra/docker-compose.yml build gateway auth core messaging media desktop

# 4. Start/Restart application containers
echo "==> Updating running application services..."
docker compose -p infra -f infra/docker-compose.yml up -d --no-build gateway auth core messaging media desktop livekit

echo "=== [$(date -u +'%Y-%m-%d %H:%M:%SZ')] Deployment complete! ==="
docker compose -p infra -f infra/docker-compose.yml ps
