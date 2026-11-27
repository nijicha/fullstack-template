# Fullstack Template

Full-stack TypeScript monorepo on Bun: **SvelteKit 3** web app, **Elysia** API with **Eden Treaty** types, **Drizzle** + PostgreSQL, **Better Auth**, and **BullMQ** background jobs on Redis.

## Quick start

Prerequisites: [Bun](https://bun.sh) 1.4.5+, Node.js 22.17+ (Vite, Vitest and Playwright run on Node), Docker.

```sh
cp .env.example .env
bun install
docker compose up -d --wait   # --wait blocks until Postgres/Redis are healthy
bun run db:migrate
bun run dev
```

| What                        | URL                          |
| --------------------------- | ---------------------------- |
| Web app                     | http://localhost:5180        |
| API                         | http://localhost:3000        |
| API docs (OpenAPI / Scalar) | http://localhost:3000/docs   |
| Health                      | http://localhost:3000/health |

Optional: `bun run db:seed` creates `demo@example.com` / `demo-password` with two projects.

Host ports avoid common defaults so they don't collide with a locally installed Postgres or Redis, or another Vite app: Postgres is on `54329`, Redis on `63799`, and web on `5180`. Change them in `.env` (`POSTGRES_PORT`, `REDIS_PORT`, `WEB_PORT`); docker compose reads the same file.

## Starting a new project from this template

1. **Name and currency.** Set `APP_NAME` and `DEFAULT_CURRENCY` in `packages/config/src/app.ts`. The API docs title, the web header and tab title, and the money defaults all read from there. Changing the currency also changes a column default, so run `bun run db:generate` afterwards.
2. **Package scope (optional).** Workspaces are named `@app/*`. To rename, replace `@app/` across the repo and run `bun install` to refresh `bun.lock`.
3. **Example code.** `projects` (API module, schema, web route, seed, tests) and the `send-welcome-email` job are examples showing each pattern end to end. Keep them as references, or delete them along with their migration lines.
4. **Secrets.** Generate a real `BETTER_AUTH_SECRET` (`openssl rand -base64 32`). In production the API refuses to start with the `.env.example` placeholder.
5. **Email.** Verify a sending domain in [Resend](https://resend.com), then set `MAIL_PROVIDER=resend`, `RESEND_API_KEY` and `MAIL_FROM` (e.g. `Acme <no-reply@mail.acme.com>`) for the worker. Set `AUTH_REQUIRE_EMAIL_VERIFICATION=true` on the API if users must confirm their address before signing in.

## Email

The API never sends mail itself. It enqueues `send-welcome-email` on sign-up, and Better Auth's callbacks enqueue `send-verification-email` and `send-password-reset-email`; the worker delivers them through a `Mailer` (`apps/worker/src/mailer.ts`):

- **`MAIL_PROVIDER=console`** (the default outside production) logs each email. In development it also prints the body, so verification and reset links can be clicked from the worker's terminal.
- **`MAIL_PROVIDER=resend`** sends through Resend. The BullMQ job id is the idempotency key, so a retried job never sends twice. Permanent errors (invalid key, bad sender, validation) fail the job at once; anything else is retried with backoff.

Production requires `MAIL_PROVIDER` to be set explicitly. Jobs carrying one-time links are removed from Redis as soon as they finish, and their payloads are never logged. Email copy lives in `apps/worker/src/emails.ts` and reads `APP_NAME`.

### Email verification

A verification link is emailed on sign-up either way. With `AUTH_REQUIRE_EMAIL_VERIFICATION=true`, sign-in is refused until it's opened: the sign-in form says so and offers to resend the link. Links land on `/verify-email`, which continues to the original page signed in, or explains an expired or broken link and sends a new one.

The e2e specs pass in both modes (`e2e/helpers.ts` follows the link when it's required), and CI runs them once per mode. To try the required mode locally without stopping your dev servers, run it on spare ports:

```sh
AUTH_REQUIRE_EMAIL_VERIFICATION=true WEB_PORT=5190 API_PORT=3010 API_URL=http://localhost:3010 \
  BETTER_AUTH_URL=http://localhost:5190 bun run test:e2e
```

## Keeping secrets out of git

- `.env` and `.env.*` (except `.env.example`), keys and certificates are gitignored.
- `bun install` enables `.githooks/pre-commit`, which runs [gitleaks](https://github.com/gitleaks/gitleaks) on staged changes and blocks commits containing secrets. It uses a local `gitleaks` binary if you have one, otherwise Docker.
- CI's `secrets` job scans the full git history on every push and pull request. Run the same scan locally with `bun run secrets:scan`.
- For a false positive, add its fingerprint to `.gitleaksignore` instead of skipping the hook.

## Scripts (repo root)

| Script                      | Does                                                                                                        |
| --------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `bun run dev`               | API, worker and web together (`bun run --parallel`), with watch mode                                        |
| `bun run lint` / `lint:fix` | Biome check / check and fix (format, lint, import sorting)                                                  |
| `bun run typecheck`         | `tsc` in every package and `svelte-check` in web                                                            |
| `bun run test`              | Vitest unit and API tests (no database or Redis needed)                                                     |
| `bun run test:e2e`          | Playwright. Needs Postgres and Redis up and migrated; starts the API and web itself, or reuses running ones |
| `bun run db:generate`       | drizzle-kit: create a migration from schema changes                                                         |
| `bun run db:migrate`        | Apply pending migrations                                                                                    |
| `bun run db:seed`           | Idempotent demo data                                                                                        |
| `bun run db:studio`         | Drizzle Studio                                                                                              |
| `bun run build`             | Production build of the web app                                                                             |

## Architecture

```
apps/
  web/        SvelteKit 3 (Svelte 5 runes, Tailwind 4, shadcn-svelte), adapter-node
  api/        Elysia HTTP server; exports `type App` for Eden
  worker/     BullMQ worker process
packages/
  config/     zod env schemas (one per process) and the shared tsconfig
  db/         Drizzle schema, client, migrations, migrator, seed
  queue/      queue name, job payload schemas/types, Redis connection, `enqueue()`
```

```
browser ──► web (SvelteKit, :5180)
              ├─ /api/auth/*  ── proxied ──► api (Elysia, :3000) ── Better Auth ──► Postgres
              └─ load/actions ── Eden ─────► api /projects, /jobs ──► Drizzle ──► Postgres
                                                         └─ enqueue ──► Redis ◄── worker
```

- **The browser only talks to the web origin.** `hooks.server.ts` proxies `/api/auth/*` to the API, so Better Auth cookies are set on the web origin and no CORS is needed. `BETTER_AUTH_URL` is therefore the **web** URL.
- **Session guard.** `hooks.server.ts` resolves the session by forwarding the cookie to the API's `/api/auth/get-session`, sets `locals.user`, and redirects anonymous users away from `/projects`. On the API, `{ auth: true }` on a route (the macro in `apps/api/src/modules/auth-plugin.ts`) returns 401 or injects `user`.
- **Typed client.** Server code in the web app calls the API through `createApi(event)` (`apps/web/src/lib/server/api.ts`), an Eden Treaty client typed by `import type { App } from '@app/api'`. It forwards the cookie. No fetch types are written by hand.
- **Thin apps.** The API's `createApp(deps)` takes its dependencies (auth, services, enqueue, health checks), so tests run it with in-memory fakes. Business logic lives in plain modules (`modules/*/service.ts`, `worker/src/jobs/*.ts`).
- **Env.** Every variable is declared in `packages/config/src/env.ts`. Each process parses its slice at startup and exits with a list of problems if anything is missing (the web app does this in the `init` hook, so builds don't need env).
- **Money** is stored as integer minor units (`budget_minor`, e.g. cents; currency from `DEFAULT_CURRENCY`), validated as integers by the API schema and the service. The web converts with string parsing in `apps/web/src/lib/money.ts`, never floats.

### Production: multiple API processes with `reusePort`

`apps/api/src/cluster.ts` (the Docker image's default command) forks `API_PROCESSES` copies of the API (0 = one per CPU). They all listen on the same port with `reusePort: true` (`SO_REUSEPORT`).

> **Load balancing across processes only happens on Linux**, where the kernel distributes connections. On macOS and Windows the flag is accepted, but one process gets all the traffic, which is why local dev runs a single process. The Docker images run on Linux, so they balance.

If any child exits unexpectedly, the launcher stops the rest and exits non-zero so the orchestrator restarts the container.

### Docker

Multi-stage `oven/bun` Dockerfiles live in `apps/*/Dockerfile`; build them from the repo root. The API and worker are bundled with `bun build` into self-contained JS, so their runtime images have no `node_modules`. The web image ships the adapter-node `build/` folder. CI builds all three images on every push and starts each one to check the bundle loads.

`docker-compose.prod.yml` runs everything: Postgres, Redis, a one-off `migrate` service, the API cluster, the worker and web (published on `:8080`).

```sh
# .env.production (gitignored):
#   POSTGRES_PASSWORD=...  BETTER_AUTH_SECRET=<32+ chars>  PUBLIC_URL=https://app.example.com
#   MAIL_PROVIDER=resend  RESEND_API_KEY=re_...  MAIL_FROM="Acme <no-reply@mail.acme.com>"
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

## How to…

### Add an API endpoint

1. Put the logic in a plain function or service under `apps/api/src/modules/<name>/` (e.g. `service.ts`), so it's testable without HTTP.
2. Define request and response schemas with Elysia `t` (see `projects/model.ts`). They drive validation, the OpenAPI docs and Eden types.
3. Create the routes in `modules/<name>/routes.ts` as a factory taking its deps. Add `{ auth: true }` to require a session.
4. Wire it in `createApp` (`src/app.ts`), adding any new dependency to `AppDeps` and building the real one in `src/index.ts`.
5. Call it from the web app with `createApi(event).<name>…` in a `+page.server.ts`. The types update automatically.
6. Add a test in `apps/api/test/` using `treaty(createApp(fakes))`.

### Add a background job

1. Add the name and zod payload schema to `jobSchemas` in `packages/queue/src/jobs.ts`.
2. Write the handler as a plain function in `apps/worker/src/jobs/<job>.ts`.
3. Register it in `handlers` in `apps/worker/src/processor.ts`. Until you do, the type checker fails, so a job can't be added without a handler.
4. Enqueue it from the API with `deps.enqueue('<job>', payload)`; the payload type is checked against the schema. Retries default to 5 attempts with exponential backoff (`packages/queue/src/producer.ts`). Pass options to override.
5. Test the handler in `apps/worker/test/`.

### Add or change a database table (migration)

1. Edit or add schema in `packages/db/src/schema/` (export new files from `schema/index.ts`).
2. `bun run db:generate --name <short_description>` creates SQL in `packages/db/migrations/`. Review it and commit it with the schema change.
3. `bun run db:migrate` applies it (production runs the same migrator through the `migrate` compose service).

Never edit a migration that has been applied anywhere; generate a new one instead. Better Auth's tables (`schema/auth.ts`) are generated by its CLI. After changing auth plugins, run `bunx auth@1.7.28 generate` against a config with the same plugins, then `db:generate`.

### Add a UI component

Use the shadcn-svelte CLI from `apps/web`: `bunx shadcn-svelte@1.8.2 add <component>`. Files in `src/lib/components/ui/` are owned by the CLI. Don't edit them; compose them in your own components instead.

## Decisions

- **Biome rather than ESLint + Prettier.** Biome 2.6 formats and lints `.svelte` files including markup (`html.experimentalFullSupportEnabled`) and targets Svelte 5. It's still marked experimental, but it handled this codebase without false positives. If a Svelte-specific lint rule becomes necessary (e.g. a11y checks inside templates), add `eslint-plugin-svelte` for `.svelte` only. `svelte-check` already covers types and Svelte compiler warnings (`--fail-on-warnings`).
- **TypeScript 6.0, not 7.** TS 7 (the native port) is the npm `latest`, but SvelteKit 3 and svelte-check declare `typescript ^6`.
- **`@elysiajs/openapi`**, which has replaced `@elysiajs/swagger` (no release since 2025). Better Auth's endpoints are merged into the same `/docs`.
- **BullMQ 6** no longer bundles ioredis; it's installed explicitly (ioredis 6) in `packages/queue`.
- **Vitest runs on Node**, as its docs support. Code under test must not touch `Bun.*` globals. Only the entrypoints (`index.ts`, `cluster.ts`) do.
- **Bun's isolated linker** (the 1.4 default for workspaces): each workspace must list the packages it imports, including dev tools like `@elysiajs/eden` in the API tests.

## Notable dependencies

Supporting packages that come with the chosen tools: `ioredis` (BullMQ 6's connection peer), `@sveltejs/adapter-node`, the shadcn-svelte init set (`bits-ui` via components, `@lucide/svelte`, `tailwind-variants`, `tw-animate-css`, `cn`, `@fontsource-variable/geist`), and `zod` (used for env and job payload validation).
