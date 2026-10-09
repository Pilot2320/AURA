FROM node:22-bookworm AS web
WORKDIR /src
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web apps/web
COPY packages packages
ENV VITE_API_URL=/api VITE_SOCKET_URL=/socket
RUN pnpm install --frozen-lockfile && pnpm --filter @aura/web build

FROM caddy:2
COPY infra/Caddyfile.prod /etc/caddy/Caddyfile
COPY infra/gateway.caddy /etc/caddy/gateway.caddy
COPY --from=web /src/apps/web/dist /srv/web
