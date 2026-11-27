import { treaty } from '@elysiajs/eden';
import type { App } from '@stack/api';
import { env } from './env.ts';

/**
 * Typed API client for server code (load functions, actions, hooks).
 * Forwards the caller's cookie so the API sees the same Better Auth session.
 * Every request/response type comes from the API's `App` type via Eden.
 */
export function createApi({ request, fetch }: { request: Request; fetch: typeof globalThis.fetch }) {
	const cookie = request.headers.get('cookie');
	return treaty<App>(env().API_URL, {
		fetcher: fetch,
		headers: cookie ? { cookie } : {},
	});
}

export type Api = ReturnType<typeof createApi>;
