import { Elysia, t } from 'elysia';

export type CheckResult = { ok: true; latencyMs: number } | { ok: false; error: string };
export type HealthChecks = Record<string, () => Promise<unknown>>;

async function runCheck(check: () => Promise<unknown>, timeoutMs: number): Promise<CheckResult> {
	const started = performance.now();
	try {
		await Promise.race([
			check(),
			new Promise((_, reject) => setTimeout(() => reject(new Error(`timed out after ${timeoutMs}ms`)), timeoutMs)),
		]);
		return { ok: true, latencyMs: Math.round(performance.now() - started) };
	} catch (error) {
		return { ok: false, error: error instanceof Error ? error.message : String(error) };
	}
}

const Check = t.Union([
	t.Object({ ok: t.Literal(true), latencyMs: t.Number() }),
	t.Object({ ok: t.Literal(false), error: t.String() }),
]);
const Health = t.Object({
	status: t.Union([t.Literal('ok'), t.Literal('degraded')]),
	checks: t.Record(t.String(), Check),
});

export const healthRoutes = (checks: HealthChecks, timeoutMs = 2_000) =>
	new Elysia({ tags: ['health'] }).get(
		'/health',
		async ({ status }) => {
			const entries = await Promise.all(
				Object.entries(checks).map(async ([name, check]) => [name, await runCheck(check, timeoutMs)] as const),
			);
			const results = Object.fromEntries(entries);
			const healthy = entries.every(([, r]) => r.ok);
			return status(healthy ? 200 : 503, { status: healthy ? 'ok' : 'degraded', checks: results } as const);
		},
		{ response: { 200: Health, 503: Health }, detail: { summary: 'Liveness + dependency checks (DB, Redis)' } },
	);
