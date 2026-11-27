import { redirect } from '@sveltejs/kit';
import { safeRedirect } from '#lib/redirect.ts';
import type { PageServerLoad } from './$types';

/**
 * Better Auth's verification link lands here (see verifyEmailCallback). On success it has
 * already signed the user in, so continue to `redirectTo`. On failure it appends ?error=…
 * (TOKEN_EXPIRED, INVALID_TOKEN, USER_NOT_FOUND…) and this page offers a fresh link.
 */
export const load: PageServerLoad = ({ locals, url }) => {
	const redirectTo = safeRedirect(url.searchParams.get('redirectTo'));
	const error = url.searchParams.get('error');
	if (!error) {
		if (locals.user) redirect(303, redirectTo);
		// Verified but not signed in (auto sign-in turned off, or a different browser's session).
		redirect(303, `/sign-in?notice=email-verified&redirectTo=${encodeURIComponent(redirectTo)}`);
	}
	return { redirectTo, expired: error === 'TOKEN_EXPIRED' };
};
