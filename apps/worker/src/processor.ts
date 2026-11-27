import { type JobName, type JobPayload, parseJobPayload } from '@stack/queue';
import type { Job } from 'bullmq';
import { type SendWelcomeEmailDeps, sendWelcomeEmail } from './jobs/send-welcome-email.ts';

export type ProcessorDeps = SendWelcomeEmailDeps;

type Handlers = { [N in JobName]: (data: JobPayload<N>, deps: ProcessorDeps) => Promise<unknown> };

/** Every JobName must have a handler; adding a job to @stack/queue without one is a type error. */
export const handlers: Handlers = {
	'send-welcome-email': sendWelcomeEmail,
};

export function createProcessor(deps: ProcessorDeps) {
	return async (job: Job<unknown, unknown, string>) => {
		const name = job.name as JobName;
		const handler = handlers[name] as ((data: unknown, deps: ProcessorDeps) => Promise<unknown>) | undefined;
		if (!handler) throw new Error(`No handler for job "${job.name}"`);
		// Validate at the boundary: Redis data is untyped, and producers may be older/newer versions.
		const data = parseJobPayload(name, job.data);
		return handler(data, deps);
	};
}
