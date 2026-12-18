# Multi-stage production container for Texas Energy Digital Twin (dt-texas)
FROM node:22-slim AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json vite.config.ts index.html ./
COPY src ./src
COPY server ./server
COPY scripts ./scripts

RUN npm run build

FROM node:22-slim AS runtime
WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends curl ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && mkdir -p /app/data/geo /app/corpus/waves \
  && chown -R node:node /app

ENV NODE_ENV=production
ENV PORT=3040

USER node

COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --chown=node:node --from=builder /app/dist ./dist
COPY --chown=node:node tsconfig.json index.html ./
COPY --chown=node:node server ./server
COPY --chown=node:node scripts ./scripts
COPY --chown=node:node src/types.ts ./src/types.ts

EXPOSE 3040

HEALTHCHECK --interval=20s --timeout=5s --start-period=8s --retries=3 \
  CMD curl -sf http://localhost:3040/api/snapshot >/dev/null || exit 1

CMD ["./node_modules/.bin/tsx", "server/index.ts"]
