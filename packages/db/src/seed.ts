/**
 * Idempotent dev seed: a demo user (demo@example.com / demo-password) with two projects.
 * Run with `bun run db:seed` after `bun run db:migrate`.
 */
import { DEFAULT_CURRENCY, databaseEnv, loadEnv } from '@app/config';
import { hashPassword } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';
import { createDb } from './client.ts';
import { account, projects, user } from './schema/index.ts';

const DEMO = { id: 'seed_demo_user', email: 'demo@example.com', name: 'Demo User', password: 'demo-password' };

const env = loadEnv(databaseEnv);
const db = createDb(env.DATABASE_URL, { max: 1 });

try {
	const existing = await db.select({ id: user.id }).from(user).where(eq(user.email, DEMO.email)).limit(1);
	if (existing.length > 0) {
		console.log(`Seed skipped: ${DEMO.email} already exists.`);
	} else {
		await db.transaction(async (tx) => {
			await tx.insert(user).values({ id: DEMO.id, email: DEMO.email, name: DEMO.name, emailVerified: true });
			// Better Auth stores email/password credentials as an account with providerId "credential".
			await tx.insert(account).values({
				id: 'seed_demo_account',
				userId: DEMO.id,
				accountId: DEMO.id,
				providerId: 'credential',
				password: await hashPassword(DEMO.password),
			});
			await tx.insert(projects).values([
				{ ownerId: DEMO.id, name: 'Website relaunch', budgetMinor: 15_000_000, currency: DEFAULT_CURRENCY },
				{ ownerId: DEMO.id, name: 'Mobile app MVP', budgetMinor: 45_050_000, currency: DEFAULT_CURRENCY },
			]);
		});
		console.log(`Seeded ${DEMO.email} / ${DEMO.password} with 2 projects.`);
	}
} finally {
	await db.close();
}
