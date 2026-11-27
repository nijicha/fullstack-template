import { redirect } from '@sveltejs/kit';
import { safeRedirect } from '#lib/redirect.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	const redirectTo = safeRedirect(url.searchParams.get('redirectTo'));
	if (locals.user) redirect(303, redirectTo);
	const notices: Record<string, string> = {
		'password-reset': 'Password updated. Sign in with your new password.',
		'email-verified': 'Email verified. You can sign in now.',
	};
	return { redirectTo, notice: notices[url.searchParams.get('notice') ?? ''] ?? null };
};
