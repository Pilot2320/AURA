#!/bin/sh
# Поднимает NATS и сервисы, включая desktop (порт 4005, без базы).
# Postgres должен уже слушать localhost:5432 (пользователь aura).
set -e
cd "$(dirname "$0")"

if ! nc -z 127.0.0.1 4222 2>/dev/null; then
  nats-server -js -a 127.0.0.1 -p 4222 >/tmp/aura-nats.log 2>&1 &
  sleep 0.4
fi

for app in auth core messaging media; do
  (cd "$app" && mix ecto.migrate)
done

(cd auth && mix phx.server) &
(cd core && mix phx.server) &
(cd messaging && mix phx.server) &
(cd media && mix phx.server) &
(cd desktop && mix phx.server) &
wait
