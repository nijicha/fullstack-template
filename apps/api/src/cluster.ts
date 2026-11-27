/**
 * Production launcher: forks N API processes that all bind API_PORT with
 * `reusePort: true`. On Linux the kernel (SO_REUSEPORT) spreads connections
 * across them. On macOS/Windows only one process will receive traffic, so
 * use this on Linux (e.g. the Docker image) and plain `bun src/index.ts` locally.
 */
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { apiEnv, loadEnv } from '@stack/config';

const env = loadEnv(apiEnv);
const count = env.API_PROCESSES > 0 ? env.API_PROCESSES : availableParallelism();
const entry = fileURLToPath(new URL(import.meta.url.endsWith('.ts') ? './index.ts' : './index.js', import.meta.url));

if (process.platform !== 'linux' && count > 1) {
	console.warn(
		`[cluster] ${process.platform}: reusePort does not load-balance here; only one process will get traffic.`,
	);
}

const children = Array.from({ length: count }, () =>
	Bun.spawn([process.execPath, entry], { stdio: ['inherit', 'inherit', 'inherit'], env: process.env }),
);
console.log(`[cluster] started ${count} API processes on port ${env.API_PORT}`);

let stopping = false;
const stop = (signal: NodeJS.Signals) => {
	stopping = true;
	for (const child of children) child.kill(signal);
};
process.on('SIGINT', () => stop('SIGINT'));
process.on('SIGTERM', () => stop('SIGTERM'));

// If any child dies unexpectedly, take the whole group down so the orchestrator restarts it.
const firstExit = await Promise.race(children.map((c) => c.exited));
if (!stopping) {
	console.error(`[cluster] a process exited with code ${firstExit}; stopping all`);
	stop('SIGTERM');
}
await Promise.all(children.map((c) => c.exited));
process.exit(stopping ? 0 : 1);
