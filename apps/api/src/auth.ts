import type { Db } from '@stack/db';
import { account, session, user, verification } from '@stack/db';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { openAPI } from 'better-auth/plugins';
import type { OpenApiExtra } from './app.ts';

export interface CreateAuthOptions {
	db: Db;
	secret: string;
	/** Public origin the browser uses (the web app proxies /api/auth/* here). */
	baseURL: string;
	onUserCreated?: (user: { id: string; email: string; name: string }) => Promise<void>;
}

export function createAuth({ db, secret, baseURL, onUserCreated }: CreateAuthOptions) {
	return betterAuth({
		secret,
		baseURL,
		basePath: '/api/auth',
		database: drizzleAdapter(db, { provider: 'pg', schema: { user, session, account, verification } }),
		emailAndPassword: { enabled: true, autoSignIn: true },
		plugins: [openAPI()],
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
