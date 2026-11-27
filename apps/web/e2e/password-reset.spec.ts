import { createDb, sql } from '@app/db';
import { expect, type Page, test } from '@playwright/test';

/**
 * Auth forms keep their submit button disabled until hydration. Wait for it before typing:
 * hydration resets the inputs, so text filled into the server-rendered HTML would be lost.
 */
async function formReady(page: Page, submit: string) {
	await expect(page.getByRole('button', { name: submit })).toBeEnabled();
}

/**
 * The worker isn't part of the e2e run, so instead of reading an inbox the test
 * reads the one-time token Better Auth stored, then follows the same link the email contains.
 */
async function latestResetToken(email: string): Promise<string> {
	const databaseUrl = process.env.DATABASE_URL;
	if (!databaseUrl) throw new Error('DATABASE_URL is not set (run via `bun run test:e2e`)');
	const db = createDb(databaseUrl, { max: 1 });
	try {
		const rows = await db.execute<{ identifier: string }>(sql`
			select v.identifier from verification v join "user" u on u.id = v.value
			where u.email = ${email} and v.identifier like 'reset-password:%'
			order by v.created_at desc limit 1`);
		const identifier = rows[0]?.identifier;
		if (!identifier) throw new Error(`no reset token for ${email}`);
		return identifier.slice('reset-password:'.length);
	} finally {
		await db.close();
	}
}

test('forgot password → reset link → sign in with the new password', async ({ page }) => {
	const email = `reset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

	await page.goto('/sign-up');
	await formReady(page, 'Sign up');
	await page.getByLabel('Name').fill('Reset User');
	await page.getByLabel('Email').fill(email);
	await page.getByLabel('Password').fill('old-password-123');
	await page.getByRole('button', { name: 'Sign up' }).click();
	await expect(page).toHaveURL(/\/projects$/);
	await page.getByRole('button', { name: 'Sign out' }).click();
	await expect(page).toHaveURL(/\/$/);

	await page.goto('/sign-in');
	await page.getByRole('link', { name: 'Forgot password?' }).click();
	await formReady(page, 'Send reset link');
	await page.getByLabel('Email').fill(email);
	await page.getByRole('button', { name: 'Send reset link' }).click();
	await expect(page.getByText('Check your email')).toBeVisible();

	// Same URL as in the email: proxied to Better Auth, which redirects to /reset-password?token=…
	const token = await expect
		.poll(() => latestResetToken(email).catch(() => ''))
		.not.toBe('')
		.then(() => latestResetToken(email));
	await page.goto(`/api/auth/reset-password/${token}?callbackURL=%2Freset-password`);
	await expect(page).toHaveURL(/\/reset-password\?token=/);

	await formReady(page, 'Update password');
	await page.getByLabel('New password', { exact: true }).fill('new-password-456');
	await page.getByLabel('Confirm new password').fill('new-password-456');
	await page.getByRole('button', { name: 'Update password' }).click();
	await expect(page).toHaveURL(/\/sign-in\?notice=password-reset/);
	await expect(page.getByText('Password updated.')).toBeVisible();

	await formReady(page, 'Sign in');
	await page.getByLabel('Email').fill(email);
	await page.getByLabel('Password').fill('new-password-456');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page).toHaveURL(/\/projects$/);

	// The link is single-use.
	await page.goto(`/api/auth/reset-password/${token}?callbackURL=%2Freset-password`);
	await expect(page.getByText('This reset link has expired or was already used')).toBeVisible();
});
