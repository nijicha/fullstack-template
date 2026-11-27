/**
 * Applies drizzle-kit generated migrations. Used by `bun run db:migrate`
 * locally and by the one-off `migrate` service in production compose,
 * so there is exactly one way migrations get applied.
 */
import { databaseEnv, loadEnv } from '@stack/config';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { createDb } from './client.ts';

const env = loadEnv(databaseEnv);
const db = createDb(env.DATABASE_URL, { max: 1 });
const migrationsFolder = process.env.MIGRATIONS_DIR ?? new URL('../migrations', import.meta.url).pathname;

try {
	await migrate(db, { migrationsFolder });
	console.log('Migrations applied.');
} finally {
	await db.close();
}
