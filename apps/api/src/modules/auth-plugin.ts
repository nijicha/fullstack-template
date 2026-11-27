import { Elysia } from 'elysia';
import type { AuthPort } from './auth-port.ts';

/**
 * Adds an `auth` macro: `{ auth: true }` on a route returns 401 without a
 * session and injects `user` / `session` otherwise. Better Auth's own routes
 * are mounted once, at the app root, in app.ts.
 */
export const authPlugin = (auth: AuthPort) =>
	new Elysia({ name: 'auth-macro' }).macro({
		auth: {
			async resolve({ status, request: { headers } }) {
				const result = await auth.getSession(headers);
				if (!result) return status(401, { message: 'Unauthorized' });
				return { user: result.user, session: result.session };
			},
		},
	});
