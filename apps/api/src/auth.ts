import type { Db } from '@app/db';
import { account, session, user, verification } from '@app/db';
import type { Enqueue } from '@app/queue';
import { type BetterAuthOptions, betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { openAPI } from 'better-auth/plugins';
import type { OpenApiExtra } from './app.ts';

/**
 * Options that shape the database schema. `auth.config.ts` reuses them so
 * `bun run auth:generate` produces tables that match what runs in production.
 */
export const authSchemaOptions = {
	basePath: '/api/auth',
	emailAndPassword: { enabled: true },
	plugins: [openAPI()],
} satisfies BetterAuthOptions;

export interface CreateAuthOptions {
	db: Db;
	secret: string;
	/** Public origin the browser uses (the web app proxies /api/auth/* here). */
	baseURL: string;
	/** Block sign-in until the emailed link is clicked. */
	requireEmailVerification: boolean;
	/** Emails go through the queue; the worker sends them with retries. */
	enqueue: Enqueue;
	onUserCreated?: (user: { id: string; email: string; name: string }) => Promise<void>;
}

/**
 * Enqueue without awaiting. Better Auth only calls the reset sender for existing
 * accounts, so awaiting Redis here would let response timing reveal which emails exist.
 */
function inBackground(task: Promise<unknown>, what: string) {
	task.catch((error) => console.error(`[auth] could not enqueue ${what}`, error));
}

export function createAuth({
	db,
	secret,
	baseURL,
	requireEmailVerification,
	enqueue,
	onUserCreated,
}: CreateAuthOptions) {
	return betterAuth({
		...authSchemaOptions,
		secret,
		baseURL,
		// Client IPs (rate limiting, sessions) come from x-forwarded-for, the default header.
		// The web proxy overwrites it with the real client address; keep the API itself off the public internet.
		database: drizzleAdapter(db, { provider: 'pg', schema: { user, session, account, verification } }),
		emailAndPassword: {
			...authSchemaOptions.emailAndPassword,
			autoSignIn: !requireEmailVerification,
			requireEmailVerification,
			revokeSessionsOnPasswordReset: true,
			sendResetPassword: async ({ user, url }) => {
				inBackground(
					enqueue('send-password-reset-email', { email: user.email, name: user.name, url }),
					'password reset email',
				);
			},
		},
		emailVerification: {
			sendOnSignUp: true,
			autoSignInAfterVerification: true,
			sendVerificationEmail: async ({ user, url }) => {
				inBackground(
					enqueue('send-verification-email', { email: user.email, name: user.name, url }),
					'verification email',
				);
			},
		},
		databaseHooks: {
			user: {
				create: {
					after: async (created) => {
						await onUserCreated?.(created);
					},
				},
			},
		},
	});
}

export type Auth = ReturnType<typeof createAuth>;

/** Better Auth's own OpenAPI schema, re-tagged and prefixed so it shows up in /docs. */
export async function betterAuthOpenApi(auth: Auth) {
	const { paths, components } = await auth.api.generateOpenAPISchema();
	const prefixed = Object.fromEntries(
		Object.entries(paths).map(([path, item]) => {
			const operations = Object.fromEntries(
				Object.entries(item as Record<string, Record<string, unknown>>).map(([method, op]) => [
					method,
					{ ...op, tags: ['auth'] },
				]),
			);
			return [`/api/auth${path}`, operations];
		}),
	);
	return { paths: prefixed, components } satisfies OpenApiExtra;
}
