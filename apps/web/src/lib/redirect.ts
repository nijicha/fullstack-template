/**
 * Only allow same-site relative redirects (prevents open redirects via ?redirectTo=).
 * `//host` and `/\host` are both protocol-relative to a browser, so they are refused.
 */
export function safeRedirect(target: string | null, fallback = '/projects'): string {
	return target?.startsWith('/') && !target.startsWith('//') && !target.startsWith('/\\') ? target : fallback;
}

/**
 * Where Better Auth sends the browser after a verification link: /verify-email signs the user
 * on to `redirectTo`, or explains the error (Better Auth appends `?error=…`) and offers a new link.
 */
export function verifyEmailCallback(redirectTo: string): string {
	return `/verify-email?redirectTo=${encodeURIComponent(redirectTo)}`;
}
