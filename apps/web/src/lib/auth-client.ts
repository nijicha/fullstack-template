import { createAuthClient } from 'better-auth/svelte';

/** Talks to /api/auth on the current origin; hooks.server.ts proxies it to the API. */
export const authClient = createAuthClient();
