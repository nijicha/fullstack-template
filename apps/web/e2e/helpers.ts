import { createDb, type Db, sql } from '@app/db';
import { expect, type Page } from '@playwright/test';
import { createEmailVerificationToken } from 'better-auth/api';
import { verifyEmailCallback } from '../src/lib/redirect.ts';

/**
 * Mirrors the API's AUTH_REQUIRE_EMAIL_VERIFICATION. Playwright and the servers it starts read the
 * same .env, and CI runs the suite once per mode, so every spec must pass either way.
 */
export const verificationRequired = process.env.AUTH_REQUIRE_EMAIL_VERIFICATION === 'true';

export const uniqueEmail = (prefix: string) =>
	`${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

function env(name: string): string {
	const value = process.env[name];
	if (!value) throw new Error(`${name} is not set (run via \`bun run test:e2e\`)`);
	return value;
}

/** Use a short-lived connection to the app database (the e2e run has no worker, so tests read state directly). */
export async function withDb<T>(fn: (db: Db) => Promise<T>): Promise<T> {
	const db = createDb(env('DATABASE_URL'), { max: 1 });
	try {
		return await fn(db);
	} finally {
		await db.close();
	}
}

/**
 * Auth forms keep their submit button disabled until hydration. Wait for it before typing:
 * hydration resets the inputs, so text filled into the server-rendered HTML would be lost.
 */
export async function formReady(page: Page, submit: string) {
	await expect(page.getByRole('button', { name: submit })).toBeEnabled();
}

/**
 * The link the verification email would contain. The email is only sent by the worker, which
 * the e2e run doesn't start, so the token is signed here exactly as Better Auth signs it.
 */
export async function verificationLink(email: string, redirectTo = '/projects'): Promise<string> {
	const rows = await withDb((db) => db.execute<{ id: string }>(sql`select id from "user" where email = ${email}`));
	const row = rows[0];
	if (!row) throw new Error(`no user ${email}`);
	const token = await createEmailVerificationToken(env('BETTER_AUTH_SECRET'), email, undefined, 3600, {
		userId: row.id,
	});
	const callbackURL = encodeURIComponent(verifyEmailCallback(redirectTo));
	return `/api/auth/verify-email?token=${token}&callbackURL=${callbackURL}`;
}

/**
 * Fill in and submit the sign-up form on the current page, ending signed in on `redirectTo`.
 * When verification is required, sign-up stops at "Check your email" and the emailed link signs the user in.
 */
export async function signUp(
	page: Page,
	user: { name: string; email: string; password: string },
	redirectTo = '/projects',
) {
	await formReady(page, 'Sign up');
	await page.getByLabel('Name').fill(user.name);
	await page.getByLabel('Email').fill(user.email);
	await page.getByLabel('Password').fill(user.password);
	await page.getByRole('button', { name: 'Sign up' }).click();
	if (verificationRequired) {
		await expect(page.getByText('Check your email')).toBeVisible();
		await page.goto(await verificationLink(user.email, redirectTo));
	}
	await expect(page).toHaveURL(new RegExp(`${redirectTo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`));
}
