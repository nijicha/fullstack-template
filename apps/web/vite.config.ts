import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true),
			},
			adapter: adapter(),
		}),
	],
	// WEB_PORT comes from the root .env (loaded by `bun --env-file` in the dev script).
	server: { port: Number(process.env.WEB_PORT ?? 5180), strictPort: true },
	preview: { port: Number(process.env.WEB_PORT ?? 5180), strictPort: true },
});
