/**
 * Used only by `bun run auth:generate`: the Better Auth CLI reads this file to
 * generate packages/db/src/schema/auth.ts. Never imported at runtime.
 * After changing auth plugins in src/auth.ts, run `bun run auth:generate && bun run db:generate`.
 */
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { authSchemaOptions } from './src/auth.ts';

export const auth = betterAuth({
	...authSchemaOptions,
	// The CLI only inspects the adapter's dialect; it never connects.
	database: drizzleAdapter({} as never, { provider: 'pg' }),
});
