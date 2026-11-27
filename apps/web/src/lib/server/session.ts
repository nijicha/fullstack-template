import { env } from './env.ts';

export interface SessionUser {
	id: string;
	email: string;
	name: string;
}
export interface Session {
	user: SessionUser;
	session: { id: string; expiresAt: string };
}

/** Asks the API (Better Auth) who the cookie belongs to. Returns null when signed out. */
export async function getSession(request: Request, fetchFn: typeof fetch = fetch): Promise<Session | null> {
	const cookie = request.headers.get('cookie');
	if (!cookie) return null;
	const res = await fetchFn(new URL('/api/auth/get-session', env().API_URL), { headers: { cookie } });
	if (!res.ok) return null;
	return (await res.json()) as Session | null;
}
