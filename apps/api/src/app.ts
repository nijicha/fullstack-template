import { APP_NAME } from '@app/config';
import type { Enqueue } from '@app/queue';
import { type ElysiaOpenAPIConfig, openapi } from '@elysiajs/openapi';
import { Elysia } from 'elysia';
import type { AuthPort } from './modules/auth-port.ts';
import { type HealthChecks, healthRoutes } from './modules/health.ts';
import { jobsRoutes } from './modules/jobs/routes.ts';
import { projectsRoutes } from './modules/projects/routes.ts';
import type { ProjectsService } from './modules/projects/service.ts';

type OpenApiDocumentation = NonNullable<ElysiaOpenAPIConfig['documentation']>;
/** Extra paths/components merged into /docs (Better Auth ships its own OpenAPI schema). */
export interface OpenApiExtra {
	paths: Record<string, unknown>;
	components: Record<string, unknown>;
}

function buildDocumentation(extra?: OpenApiExtra): OpenApiDocumentation {
	const documentation: OpenApiDocumentation = {
		info: { title: `${APP_NAME} API`, version: '0.0.0' },
		tags: [
			{ name: 'projects', description: 'Example CRUD resource' },
			{ name: 'jobs', description: 'Background jobs' },
			{ name: 'health', description: 'Health checks' },
			{ name: 'auth', description: 'Better Auth (mounted at /api/auth)' },
		],
	};
	// Better Auth's schema is plain JSON from a different OpenAPI typing; merge it as data.
	return extra ? Object.assign(documentation, extra) : documentation;
}

export interface AppDeps {
	auth: AuthPort;
	projects: ProjectsService;
	enqueue: Enqueue;
	healthChecks: HealthChecks;
	/** Extra OpenAPI paths/components, e.g. Better Auth's generated schema. */
	openApiExtra?: OpenApiExtra;
}

/**
 * Builds the HTTP app from its dependencies. No I/O happens here, so tests can
 * call `createApp(fakes).handle(request)` without Postgres or Redis.
 */
export function createApp(deps: AppDeps) {
	return (
		new Elysia()
			.use(
				openapi({
					path: '/docs',
					documentation: buildDocumentation(deps.openApiExtra),
				}),
			)
			.onError(({ code, error, status }) => {
				if (code === 'VALIDATION' || code === 'NOT_FOUND' || code === 'PARSE') return;
				if (error instanceof RangeError) return status(422, { message: error.message });
				console.error('[api] unhandled error', error);
			})
			// Better Auth handles everything under /api/auth/* (its basePath).
			.mount(deps.auth.handler)
			.use(healthRoutes(deps.healthChecks))
			.use(projectsRoutes(deps))
			.use(jobsRoutes(deps))
	);
}

/** Imported (type-only) by the web app for Eden Treaty. */
export type App = ReturnType<typeof createApp>;
