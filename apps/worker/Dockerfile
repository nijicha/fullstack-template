# syntax=docker/dockerfile:1
# Build from the repo root: docker build -f apps/worker/Dockerfile -t stack-worker .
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

FROM deps AS build
COPY . .
RUN bun run --cwd apps/worker build

FROM oven/bun:${BUN_VERSION}-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /repo/apps/worker/dist ./
USER bun
# BullMQ's worker.close() waits for active jobs on SIGTERM; give it time (compose: stop_grace_period).
CMD ["bun", "index.js"]
