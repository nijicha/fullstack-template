import { treaty } from '@elysiajs/eden';
import type { Project } from '@stack/db';
import type { JobName } from '@stack/queue';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import type { AuthPort, SessionUser } from '../src/modules/auth-port.ts';
import { assertMinorUnits, type ProjectsService } from '../src/modules/projects/service.ts';

const alice: SessionUser = { id: 'user_alice', email: 'alice@example.com', name: 'Alice' };

/** In-memory stand-ins: the HTTP layer is tested without Postgres, Redis or Better Auth. */
function createFakes() {
	const rows: Project[] = [];
	const enqueued: { name: JobName; data: unknown }[] = [];
	const projects: ProjectsService = {
		list: async (ownerId) => rows.filter((p) => p.ownerId === ownerId),
		get: async (ownerId, id) => rows.find((p) => p.ownerId === ownerId && p.id === id),
		create: async (ownerId, input) => {
			assertMinorUnits(input.budgetMinor);
			const now = new Date();
			const row = { id: crypto.randomUUID(), ownerId, ...input, createdAt: now, updatedAt: now };
			rows.push(row);
			return row;
		},
		update: async () => undefined,
		remove: async () => false,
	};
	const auth: AuthPort = {
		handler: async () => new Response('auth', { status: 200 }),
		// "Signed in" means the request carries `cookie: session=alice`.
		getSession: async (headers) =>
			headers.get('cookie') === 'session=alice'
				? { user: alice, session: { id: 'sess_1', expiresAt: new Date(Date.now() + 60_000) } }
				: null,
	};
	const app = createApp({
		auth,
		projects,
		enqueue: async (name, data) => {
			enqueued.push({ name, data });
			return { id: String(enqueued.length) };
		},
		healthChecks: { database: async () => {}, redis: async () => {} },
	});
	return { app, rows, enqueued };
}

describe('projects API', () => {
	let fakes: ReturnType<typeof createFakes>;
	let api: ReturnType<typeof treaty<typeof fakes.app>>;
	let anon: ReturnType<typeof treaty<typeof fakes.app>>;

	beforeEach(() => {
		fakes = createFakes();
		// Eden Treaty accepts an Elysia instance and calls app.handle() directly: no network.
		api = treaty(fakes.app, { headers: { cookie: 'session=alice' } });
		anon = treaty(fakes.app);
	});

	it('rejects unauthenticated requests', async () => {
		const { status } = await anon.projects.get();
		expect(status).toBe(401);
	});

	it('creates and lists projects for the signed-in user', async () => {
		const created = await api.projects.post({ name: 'Launch', budgetMinor: 150_050, currency: 'THB' });
		expect(created.status).toBe(201);
		expect(created.data).toMatchObject({ name: 'Launch', budgetMinor: 150_050, ownerId: alice.id });

		const listed = await api.projects.get();
		expect(listed.status).toBe(200);
		expect(listed.data?.map((p) => p.name)).toEqual(['Launch']);
	});

	it('validates the body with t schemas (money must be integer minor units)', async () => {
		const res = await fakes.app.handle(
			new Request('http://localhost/projects', {
				method: 'POST',
				headers: { 'content-type': 'application/json', cookie: 'session=alice' },
				body: JSON.stringify({ name: 'Float', budgetMinor: 10.5 }),
			}),
		);
		expect(res.status).toBe(422);
		expect(fakes.rows).toHaveLength(0);
	});

	it('enqueues a typed welcome-email job for the current user', async () => {
		const { status, data } = await api.jobs['welcome-email'].post();
		expect(status).toBe(202);
		expect(data).toEqual({ jobId: '1' });
		expect(fakes.enqueued).toEqual([
			{ name: 'send-welcome-email', data: { userId: alice.id, email: alice.email, name: alice.name } },
		]);
	});

	it('reports health', async () => {
		const { status, data } = await anon.health.get();
		expect(status).toBe(200);
		expect(data?.status).toBe('ok');
	});
});
