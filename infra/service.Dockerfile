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

ENV MIX_ENV=prod \
    HEX_HTTP_TIMEOUT=120

WORKDIR /aura/services/${APP}
RUN (mix deps.get --only prod || (sleep 2 && mix deps.get --only prod) || (sleep 5 && mix deps.get --only prod)) \
    && mix compile

EXPOSE 4000
HEALTHCHECK --interval=10s --retries=12 CMD curl -fsS http://127.0.0.1:4000/health
CMD mix ecto.migrate && mix phx.server
