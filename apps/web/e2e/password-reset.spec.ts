import { sql } from '@app/db';
import { expect, test } from '@playwright/test';
import { formReady, signUp, uniqueEmail, withDb } from './helpers.ts';

/** The e2e run has no worker, so read the one-time token Better Auth stored instead of an inbox. */
async function latestResetToken(email: string): Promise<string> {
	const rows = await withDb((db) =>
		db.execute<{ identifier: string }>(sql`
			select v.identifier from verification v join "user" u on u.id = v.value
			where u.email = ${email} and v.identifier like 'reset-password:%'
			order by v.created_at desc limit 1`),
	);
	const identifier = rows[0]?.identifier;
	if (!identifier) throw new Error(`no reset token for ${email}`);
	return identifier.slice('reset-password:'.length);
}

test('forgot password → reset link → sign in with the new password', async ({ page }) => {
	const email = uniqueEmail('reset');

	await page.goto('/sign-up');
	await signUp(page, { name: 'Reset User', email, password: 'old-password-123' });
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
