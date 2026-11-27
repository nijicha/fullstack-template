/** Only allow same-site relative redirects (prevents open redirects via ?redirectTo=). */
export function safeRedirect(target: string | null, fallback = '/projects'): string {
	return target?.startsWith('/') && !target.startsWith('//') ? target : fallback;
}
