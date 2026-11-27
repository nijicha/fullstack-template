import { z } from 'zod';

/**
 * Every environment variable the app reads is declared here, once.
 * Each process parses only the slice it needs, at startup, and exits on error.
 */
const nodeEnv = z.enum(['development', 'test', 'production']).default('development');
const url = z.url();

export const databaseEnv = z.object({
	DATABASE_URL: url,
});

export const redisEnv = z.object({
	REDIS_URL: url,
});

/** Values shipped in .env.example. Fine for dev, refused in production. */
const PLACEHOLDER_SECRET = /change-me|dev-only/i;

export const apiEnv = z
	.object({
		NODE_ENV: nodeEnv,
		...databaseEnv.shape,
		...redisEnv.shape,
		API_PORT: z.coerce.number().int().positive().default(3000),
		/** Processes to fork in production (`bun run start`). 0 = one per CPU. */
		API_PROCESSES: z.coerce.number().int().min(0).default(0),
		BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET must be at least 32 characters'),
		/** Public origin the browser talks to (the web app, which proxies /api/auth to the API). */
		BETTER_AUTH_URL: url,
	})
	.superRefine((env, ctx) => {
		if (env.NODE_ENV !== 'production') return;
		if (PLACEHOLDER_SECRET.test(env.BETTER_AUTH_SECRET)) {
			ctx.addIssue({
				code: 'custom',
				path: ['BETTER_AUTH_SECRET'],
				message: 'is the .env.example placeholder; generate one with `openssl rand -base64 32`',
			});
		}
	});

export const workerEnv = z.object({
	NODE_ENV: nodeEnv,
	...redisEnv.shape,
	WORKER_CONCURRENCY: z.coerce.number().int().positive().default(5),
});

export const webEnv = z.object({
	NODE_ENV: nodeEnv,
	/** Internal URL the SvelteKit server uses to reach the API. */
	API_URL: url,
});

export type ApiEnv = z.infer<typeof apiEnv>;
export type WorkerEnv = z.infer<typeof workerEnv>;
export type WebEnv = z.infer<typeof webEnv>;

export class EnvError extends Error {
	override name = 'EnvError';
}

/** Parse `source` against `schema`; throws a readable EnvError listing every problem. */
export function parseEnv<S extends z.ZodType>(
	schema: S,
	source: Record<string, string | undefined> = process.env,
): z.infer<S> {
	const result = schema.safeParse(source);
	if (result.success) return result.data;
	const lines = result.error.issues.map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`);
	throw new EnvError(`Invalid environment variables:\n${lines.join('\n')}\nSee .env.example.`);
}

/** parseEnv, but print and exit(1) on failure. Use at process entry points. */
export function loadEnv<S extends z.ZodType>(schema: S): z.infer<S> {
	try {
		return parseEnv(schema);
	} catch (error) {
		if (error instanceof EnvError) {
			console.error(error.message);
			process.exit(1);
		}
		throw error;
	}
}
