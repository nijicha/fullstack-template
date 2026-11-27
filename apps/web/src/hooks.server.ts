import { redirect } from '@sveltejs/kit';
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { proxyToApi } from '#lib/server/auth-proxy.ts';
import { env } from '#lib/server/env.ts';
import { getSession } from '#lib/server/session.ts';

/** Routes that need a signed-in user. Everything else is public. */
const PROTECTED = ['/projects'];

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

	const isProtected = PROTECTED.some((p) => event.url.pathname === p || event.url.pathname.startsWith(`${p}/`));
	if (isProtected && !event.locals.user) {
		redirect(303, `/sign-in?redirectTo=${encodeURIComponent(event.url.pathname + event.url.search)}`);
	}

	return resolve(event);
};
