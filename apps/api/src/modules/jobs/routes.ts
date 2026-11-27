import type { Enqueue } from '@stack/queue';
import { Elysia, t } from 'elysia';
import { authPlugin } from '../auth-plugin.ts';
import type { AuthPort } from '../auth-port.ts';

export const jobsRoutes = (deps: { auth: AuthPort; enqueue: Enqueue }) =>
	new Elysia({ prefix: '/jobs', tags: ['jobs'] }).use(authPlugin(deps.auth)).post(
		'/welcome-email',
		async ({ user, status }) => {
			const job = await deps.enqueue('send-welcome-email', { userId: user.id, email: user.email, name: user.name });
			return status(202, { jobId: job.id });
		},
		{
			auth: true,
			response: { 202: t.Object({ jobId: t.String() }) },
			detail: { summary: 'Enqueue a welcome email for the signed-in user' },
		},
	);
