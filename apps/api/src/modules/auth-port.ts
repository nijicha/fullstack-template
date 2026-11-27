/**
 * The slice of Better Auth the HTTP layer depends on. Tests pass a fake;
 * production passes the real `auth` instance (see index.ts).
 */
export interface SessionUser {
	id: string;
	email: string;
	name: string;
}

export interface AuthPort {
	handler: (request: Request) => Promise<Response>;
	getSession: (headers: Headers) => Promise<{ user: SessionUser; session: { id: string; expiresAt: Date } } | null>;
}
