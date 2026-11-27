import { redirect } from '@sveltejs/kit';
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { proxyToApi } from '#lib/server/auth-proxy.ts';
import { env } from '#lib/server/env.ts';
import { getSession } from '#lib/server/session.ts';

/**
 * Every route inside src/routes/(app)/ requires a signed-in user; everything else is public.
 * Guarding here (not in a layout load) also covers form actions and +server endpoints.
 */
const isProtected = (routeId: string | null) => routeId?.startsWith('/(app)/') ?? false;

/** Fail fast: validate env when the server starts, not on the first request. */
export const init: ServerInit = () => {
	env();
};

export const handle: Handle = async ({ event, resolve }) => {
	if (event.url.pathname.startsWith('/api/auth/')) {
		return proxyToApi(event.request, event.getClientAddress());
	}

	const session = await getSession(event.request);
	event.locals.user = session?.user ?? null;
	event.locals.session = session?.session ?? null;

	if (isProtected(event.route.id) && !event.locals.user) {
		redirect(303, `/sign-in?redirectTo=${encodeURIComponent(event.url.pathname + event.url.search)}`);
	}

	return resolve(event);
};
