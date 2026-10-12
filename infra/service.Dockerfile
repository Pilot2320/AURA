FROM elixir:1.18

RUN apt-get update && apt-get install -y --no-install-recommends \
      build-essential git ca-certificates curl \
    && rm -rf /var/lib/apt/lists/* \
    && mix local.hex --force \
    && mix local.rebar --force

WORKDIR /aura
COPY packages packages
COPY services/aura_common services/aura_common
ARG APP
COPY services/${APP} services/${APP}

ARG AUTH_JWKS_URL=http://auth:4000/auth/.well-known/jwks.json
ARG MEDIA_URL=http://media:4000
ARG INTERNAL_TOKEN=change-me
ARG LIVEKIT_URL=ws://livekit:7880
ARG LIVEKIT_API_KEY=devkey
ARG LIVEKIT_API_SECRET=devsecret-must-be-at-least-32-chars
ENV MIX_ENV=prod \
    AUTH_JWKS_URL=$AUTH_JWKS_URL \
    MEDIA_URL=$MEDIA_URL \
    INTERNAL_TOKEN=$INTERNAL_TOKEN \
    LIVEKIT_URL=$LIVEKIT_URL \
    LIVEKIT_API_KEY=$LIVEKIT_API_KEY \
    LIVEKIT_API_SECRET=$LIVEKIT_API_SECRET

WORKDIR /aura/services/${APP}
RUN mix deps.get --only prod && mix compile

EXPOSE 4000
HEALTHCHECK --interval=10s --retries=12 CMD curl -fsS http://127.0.0.1:4000/health
CMD mix ecto.migrate && mix phx.server
