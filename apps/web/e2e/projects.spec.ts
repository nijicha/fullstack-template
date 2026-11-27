import { expect, test } from '@playwright/test';

test('sign up, create a project, sign out', async ({ page }) => {
	const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

	await page.goto('/projects');
	await expect(page).toHaveURL(/\/sign-in\?redirectTo=%2Fprojects/);

	await page.getByRole('link', { name: 'Create an account' }).click();
	await page.getByLabel('Name').fill('E2E User');
	await page.getByLabel('Email').fill(email);
	await page.getByLabel('Password').fill('correct-horse-battery');
	await page.getByRole('button', { name: 'Sign up' }).click();

	await expect(page).toHaveURL(/\/projects$/);
	await expect(page.getByTestId('current-user')).toHaveText(email);
	await expect(page.getByText('No projects yet')).toBeVisible();

	await page.getByLabel('Name').fill('Website relaunch');
	await page.getByLabel('Budget (THB)').fill('1500.50');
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
