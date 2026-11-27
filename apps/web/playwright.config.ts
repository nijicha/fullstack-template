import { defineConfig, devices } from '@playwright/test';

const webPort = Number(process.env.WEB_PORT ?? 5180);
const baseURL = `http://localhost:${webPort}`;
const apiPort = Number(process.env.API_PORT ?? 3000);

/**
 * Starts the API and the web app (production build via `vite preview` in CI,
 * dev server locally) and reuses already-running servers outside CI.
 * Postgres and Redis must be up and migrated first.
 */
export default defineConfig({
	testDir: './e2e',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
	use: { baseURL, trace: 'retain-on-failure' },
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
	webServer: [
		{
			command: 'bun run --cwd ../api start',
			url: `http://localhost:${apiPort}/health`,
			reuseExistingServer: !process.env.CI,
			stdout: 'pipe',
		},
		{
			command: process.env.CI ? 'bun run build && bun run preview' : 'bun run dev',
			url: baseURL,
			reuseExistingServer: !process.env.CI,
			timeout: 120_000,
		},
	],
});
