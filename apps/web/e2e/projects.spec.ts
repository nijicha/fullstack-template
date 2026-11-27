import { expect, test } from '@playwright/test';
import { signUp, uniqueEmail } from './helpers.ts';

test('sign up, create a project, sign out', async ({ page }) => {
	const email = uniqueEmail('e2e');

	await page.goto('/projects');
	await expect(page).toHaveURL(/\/sign-in\?redirectTo=%2Fprojects/);

	await page.getByRole('link', { name: 'Create an account' }).click();
	await signUp(page, { name: 'E2E User', email, password: 'correct-horse-battery' });
	await expect(page.getByTestId('current-user')).toHaveText(email);
	await expect(page.getByText('No projects yet')).toBeVisible();

	await page.getByLabel('Name').fill('Website relaunch');
	await page.getByLabel(/^Budget/).fill('1500.50');
	await page.getByRole('button', { name: 'Create' }).click();

	const row = page.getByTestId('project-row').filter({ hasText: 'Website relaunch' });
	await expect(row).toBeVisible();
	await expect(row).toContainText('1,500.50');

	// Survives a full reload (server-rendered through Eden, not just client state).
	await page.reload();
	await expect(row).toBeVisible();

	await page.getByRole('button', { name: 'Sign out' }).click();
	await expect(page).toHaveURL(/\/$/);
	await page.goto('/projects');
	await expect(page).toHaveURL(/\/sign-in/);
});
