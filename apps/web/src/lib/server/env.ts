import { loadEnv, type WebEnv, webEnv } from '@stack/config';

let cached: WebEnv | undefined;

/** Validated server env. Parsed on first use (from the `init` hook at startup), never at build time. */
export function env(): WebEnv {
	cached ??= loadEnv(webEnv);
	return cached;
}
