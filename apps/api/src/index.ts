import { apiEnv, loadEnv } from '@app/config';
import { createDb, sql } from '@app/db';
import { createQueue, createRedisConnection, enqueue } from '@app/queue';
import { createApp } from './app.ts';
import { betterAuthOpenApi, createAuth } from './auth.ts';
import { createProjectsService } from './modules/projects/service.ts';

const env = loadEnv(apiEnv);
const db = createDb(env.DATABASE_URL);
const redis = createRedisConnection(env.REDIS_URL, 'producer');
const queue = createQueue(redis);

const enqueueJob: Parameters<typeof createApp>[0]['enqueue'] = (name, data) => enqueue(queue, name, data);

const auth = createAuth({
	db,
	secret: env.BETTER_AUTH_SECRET,
	baseURL: env.BETTER_AUTH_URL,
	requireEmailVerification: env.AUTH_REQUIRE_EMAIL_VERIFICATION,
	enqueue: enqueueJob,
	onUserCreated: async (user) => {
		// Don't fail sign-up if Redis is briefly unavailable; the endpoint can re-enqueue.
		await enqueueJob('send-welcome-email', { userId: user.id, email: user.email, name: user.name }).catch((error) =>
			console.error('[api] could not enqueue welcome email', error),
		);
	},
});

const app = createApp({
	openApiExtra: await betterAuthOpenApi(auth),
	auth: { handler: auth.handler, getSession: (headers) => auth.api.getSession({ headers }) },
	projects: createProjectsService(db),
	enqueue: enqueueJob,
	healthChecks: {
		database: () => db.execute(sql`select 1`),
		redis: () => redis.ping(),
	},
}).listen({
	port: env.API_PORT,
	// Lets several processes bind the same port; the Linux kernel load-balances between them.
	// On macOS/Windows the flag is accepted but only one process receives connections.
	reusePort: true,
});

console.log(`[api] pid ${process.pid} listening on http://localhost:${app.server?.port} (docs: /docs)`);

let shuttingDown = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
	process.on(signal, async () => {
		if (shuttingDown) return;
		shuttingDown = true;
		await app.stop();
		await Promise.allSettled([queue.close(), db.close()]);
		redis.disconnect();
		process.exit(0);
	});
}
