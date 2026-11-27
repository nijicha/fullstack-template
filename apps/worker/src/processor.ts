import { type JobName, type JobPayload, safeParseJobPayload } from '@app/queue';
import { type Job, UnrecoverableError } from 'bullmq';
import { sendPasswordResetEmail, sendVerificationEmail } from './jobs/send-auth-emails.ts';
import { sendWelcomeEmail } from './jobs/send-welcome-email.ts';
import type { JobContext, JobDeps } from './jobs/types.ts';
import { MailError } from './mailer.ts';

export type ProcessorDeps = JobDeps;

type Handlers = { [N in JobName]: (data: JobPayload<N>, deps: JobDeps, ctx: JobContext) => Promise<unknown> };

/** Every JobName must have a handler; adding a job to @app/queue without one is a type error. */
export const handlers: Handlers = {
	'send-welcome-email': sendWelcomeEmail,
	'send-verification-email': sendVerificationEmail,
	'send-password-reset-email': sendPasswordResetEmail,
};

type AnyHandler = (data: unknown, deps: JobDeps, ctx: JobContext) => Promise<unknown>;

export function createProcessor(deps: ProcessorDeps) {
	return async (job: Job<unknown, unknown, string>) => {
		const name = job.name as JobName;
		const handler = handlers[name] as AnyHandler | undefined;
		if (!handler) throw new UnrecoverableError(`No handler for job "${job.name}"`);
		// Validate at the boundary: Redis data is untyped, and producers may be older/newer versions.
		const parsed = safeParseJobPayload(name, job.data);
		if (!parsed.success) throw new UnrecoverableError(`Invalid payload for "${job.name}": ${parsed.error}`);
		try {
			return await handler(parsed.data, deps, { jobId: job.id ?? `${job.name}:${job.timestamp}` });
		} catch (error) {
			// Retrying can't fix a rejected address or API key: fail now instead of burning attempts.
			if (error instanceof MailError && error.permanent) throw new UnrecoverableError(error.message);
			throw error;
		}
	};
}
