# syntax=docker/dockerfile:1
# Build from the repo root: docker build -f apps/api/Dockerfile -t stack-api .
ARG BUN_VERSION=1.4.5

# ---- deps: install the whole workspace from the lockfile (cached until a manifest changes)
FROM oven/bun:${BUN_VERSION} AS deps
WORKDIR /repo
COPY package.json bun.lock bunfig.toml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/worker/package.json apps/worker/
COPY packages/config/package.json packages/config/
COPY packages/db/package.json packages/db/
COPY packages/queue/package.json packages/queue/
RUN bun install --frozen-lockfile --ignore-scripts

# ---- build: bundle the API (and the migration runner) into self-contained JS
FROM deps AS build
COPY . .
RUN bun run --cwd apps/api build \
 && bun build packages/db/src/migrate.ts --target=bun --outfile=apps/api/dist/migrate.js

# ---- runtime: no node_modules, no sources; just the bundles + migration SQL
FROM oven/bun:${BUN_VERSION}-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production MIGRATIONS_DIR=/app/migrations
COPY --from=build /repo/apps/api/dist ./
COPY --from=build /repo/packages/db/migrations ./migrations
USER bun
EXPOSE 3000
# cluster.js forks API_PROCESSES copies of index.js sharing the port via reusePort
# (kernel load-balanced on Linux). Run `bun migrate.js` as a one-off for migrations.
CMD ["bun", "cluster.js"]
