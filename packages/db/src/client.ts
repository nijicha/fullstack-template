import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema/index.ts';

export function createDb(databaseUrl: string, options: { max?: number } = {}) {
	const client = postgres(databaseUrl, { max: options.max ?? 10 });
	const db = drizzle({ client, schema, casing: 'snake_case' });
	return Object.assign(db, { close: () => client.end({ timeout: 5 }) });
}

export type Db = ReturnType<typeof createDb>;
