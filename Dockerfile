# syntax=docker/dockerfile:1.7

FROM node:26-trixie-slim AS deps
WORKDIR /app

COPY package.json package-lock.json ./
# better-sqlite3@13 поставляет готовые N-API пребилды для linux-x64 и linux-arm64;
# --ignore-scripts исключает ненужную сборку через node-gyp и проверяется сразу ниже.
RUN npm ci --ignore-scripts \
 && node -e "const DB = require('better-sqlite3'); const db = new DB(':memory:'); db.close();"

FROM node:26-trixie-slim AS builder
WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json next.config.ts tsconfig.json postcss.config.mjs eslint.config.mjs next-env.d.ts ./
COPY public ./public
COPY drizzle ./drizzle
COPY src ./src

RUN npm run build

FROM node:26-trixie-slim AS runner
WORKDIR /app

LABEL org.opencontainers.image.title="ColorCRM" \
      org.opencontainers.image.description="Self-hosted CRM for freelance colorists" \
      org.opencontainers.image.source="https://github.com/cracsant/colorcrm"

RUN apt-get update \
 && apt-get install -y --no-install-recommends tzdata \
 && rm -rf /var/lib/apt/lists/* \
 && groupadd --system --gid 1001 colorcrm \
 && useradd --system --uid 1001 --gid 1001 --home-dir /app --shell /usr/sbin/nologin colorcrm \
 && mkdir -p /data \
 && chown -R 1001:1001 /app /data

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    CRM_DATA_DIR=/data \
    CRM_REQUIRE_AUTH=true \
    CRM_AUTO_RESTART=true

COPY --from=builder --chown=1001:1001 /app/public ./public
COPY --from=builder --chown=1001:1001 /app/.next/standalone ./
COPY --from=builder --chown=1001:1001 /app/.next/static ./.next/static
COPY --from=builder --chown=1001:1001 /app/drizzle ./drizzle
# Гарантируем права на чтение /app для любого UID (например, user: "1000:1000" в docker-compose.yml),
# а кэш Next.js (.next/cache) переносим в /tmp, чтобы контейнер работал без ошибок с read_only: true.
RUN rm -rf /app/.next/cache \
 && ln -s /tmp/next-cache /app/.next/cache \
 && chmod -R a+rX /app

USER 1001:1001

EXPOSE 3000
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]

CMD ["sh", "-c", "mkdir -p /tmp/next-cache && exec node server.js"]
