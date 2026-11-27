# syntax=docker/dockerfile:1
# Build from the repo root: docker build -f apps/web/Dockerfile -t stack-web .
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
# All web deps are devDependencies, so adapter-node bundles them into build/.
RUN bun run --cwd apps/web build

FROM oven/bun:${BUN_VERSION}-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY --from=build /repo/apps/web/build ./build
COPY --from=build /repo/apps/web/package.json ./package.json
USER bun
EXPOSE 3000
# adapter-node needs ORIGIN (public URL) at runtime, plus API_URL for the server-side Eden client.
CMD ["bun", "build/index.js"]
