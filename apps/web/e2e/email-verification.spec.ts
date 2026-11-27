import { sql } from '@app/db';
import { expect, test } from '@playwright/test';
import { formReady, uniqueEmail, verificationLink, verificationRequired, withDb } from './helpers.ts';

const emailVerified = async (email: string) => {
	const rows = await withDb((db) =>
		db.execute<{ verified: boolean }>(sql`select email_verified as verified from "user" where email = ${email}`),
	);
	return rows[0]?.verified;
};

test('verification required: sign-in is refused until the emailed link is opened', async ({ page }) => {
	test.skip(!verificationRequired, 'runs with AUTH_REQUIRE_EMAIL_VERIFICATION=true');
	const email = uniqueEmail('verify');
	const password = 'verify-password-123';

	await page.goto('/sign-up');
	await formReady(page, 'Sign up');
	await page.getByLabel('Name').fill('Verify User');
	await page.getByLabel('Email').fill(email);
	await page.getByLabel('Password').fill(password);
	await page.getByRole('button', { name: 'Sign up' }).click();
	await expect(page.getByText('Check your email')).toBeVisible();
	await expect(page).toHaveURL(/\/sign-up$/);

	// Signing in before verifying explains why and offers a new link.
	await page.goto('/sign-in');
	await formReady(page, 'Sign in');
	await page.getByLabel('Email').fill(email);
	await page.getByLabel('Password').fill(password);
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page.getByText('Verify your email first')).toBeVisible();
	await page.getByRole('button', { name: 'Resend verification email' }).click();
	await expect(page.getByRole('status')).toContainText(`A new verification link is on its way to ${email}`);
	expect(await emailVerified(email)).toBe(false);

	// The link signs the user in and continues to the app.
	await page.goto(await verificationLink(email));
	await expect(page).toHaveURL(/\/projects$/);
	await expect(page.getByTestId('current-user')).toHaveText(email);
	expect(await emailVerified(email)).toBe(true);

	// From now on, the password alone is enough.
	await page.getByRole('button', { name: 'Sign out' }).click();
	await page.goto('/sign-in');
	await formReady(page, 'Sign in');
	await page.getByLabel('Email').fill(email);
	await page.getByLabel('Password').fill(password);
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page).toHaveURL(/\/projects$/);
});

test('verification optional: the link marks a signed-in user verified', async ({ page }) => {
	test.skip(verificationRequired, 'runs with AUTH_REQUIRE_EMAIL_VERIFICATION=false');
	const email = uniqueEmail('verify');

	await page.goto('/sign-up');
	await formReady(page, 'Sign up');
	await page.getByLabel('Name').fill('Verify User');
	await page.getByLabel('Email').fill(email);
	await page.getByLabel('Password').fill('verify-password-123');
	await page.getByRole('button', { name: 'Sign up' }).click();
	await expect(page).toHaveURL(/\/projects$/);
	expect(await emailVerified(email)).toBe(false);

	await page.goto(await verificationLink(email));
	await expect(page).toHaveURL(/\/projects$/);
	expect(await emailVerified(email)).toBe(true);
});

test('a broken verification link explains itself and offers a new one', async ({ page }) => {
	await page.goto(
		`/api/auth/verify-email?token=not-a-token&callbackURL=${encodeURIComponent('/verify-email?redirectTo=/projects')}`,
	);
	await expect(page).toHaveURL(/\/verify-email\?.*error=/);
	await expect(page.getByText("This verification link isn't valid")).toBeVisible();

	// The button stays disabled until there's an email, so formReady can't tell when hydration is done.
	// Retry instead: text typed before hydration is reset, leaving the button disabled.
	const resend = page.getByRole('button', { name: 'Resend verification email' });
	await expect(resend).toBeDisabled();
	const email = uniqueEmail('nobody');
	await expect(async () => {
		await page.getByLabel('Email').fill(email);
		await expect(resend).toBeEnabled({ timeout: 500 });
	}).toPass();
	await resend.click();
	// Same answer whether or not the account exists.
	await expect(page.getByRole('status')).toContainText('A new verification link is on its way');
});
