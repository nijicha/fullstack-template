/**
 * Applies drizzle-kit generated migrations. Used by `bun run db:migrate`
 * locally and by the one-off `migrate` service in production compose,
 * so there is exactly one way migrations get applied.
 */
import { databaseEnv, loadEnv } from '@stack/config';
import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { createDb } from './client.ts';

const env = loadEnv(databaseEnv);
const db = createDb(env.DATABASE_URL, { max: 1 });
const migrationsFolder = process.env.MIGRATIONS_DIR ?? new URL('../migrations', import.meta.url).pathname;

/** `docker compose up -d` returns before Postgres accepts connections; wait up to ~30s. */
async function waitForDatabase(attempts = 30): Promise<void> {
	for (let i = 1; ; i++) {
		try {
			await db.execute(sql`select 1`);
			return;
		} catch (error) {
			if (i >= attempts) throw error;
			if (i === 1) console.log('Waiting for the database…');
			await new Promise((resolve) => setTimeout(resolve, 1_000));
		}
	}
}

try {
	await waitForDatabase();
	await migrate(db, { migrationsFolder });
	console.log('Migrations applied.');
} finally {
	await db.close();
}
