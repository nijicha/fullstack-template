import { defineConfig } from 'vitest/config';

// One root config; each project is a workspace with its own tests.
// Vitest runs on Node, so code under test must not depend on Bun globals.
export default defineConfig({
	test: {
		projects: [
			{ test: { name: 'api', root: './apps/api', include: ['test/**/*.test.ts'], environment: 'node' } },
			{ test: { name: 'worker', root: './apps/worker', include: ['test/**/*.test.ts'], environment: 'node' } },
			// Plain modules in the web app (no SvelteKit runtime); UI flows are covered by Playwright.
			{ test: { name: 'web', root: './apps/web', include: ['src/**/*.test.ts'], environment: 'node' } },
		],
	},
});
