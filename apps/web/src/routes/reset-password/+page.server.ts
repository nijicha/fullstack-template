import type { PageServerLoad } from './$types';

/** Better Auth redirects here with ?token=… (valid link) or ?error=INVALID_TOKEN (expired or used). */
export const load: PageServerLoad = ({ url }) => ({
	token: url.searchParams.get('token'),
	invalid: url.searchParams.has('error'),
});
