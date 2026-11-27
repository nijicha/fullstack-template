import type { JobPayload } from '@app/queue';
import { welcomeEmail } from '../emails.ts';
import type { JobContext, JobDeps } from './types.ts';

/** Plain function: no BullMQ types, so it's trivially unit-testable. Throwing triggers a retry. */
export async function sendWelcomeEmail(data: JobPayload<'send-welcome-email'>, deps: JobDeps, ctx: JobContext) {
	const { messageId } = await deps.mailer.send(welcomeEmail(data.email, data.name), { idempotencyKey: ctx.jobId });
	deps.logger.info('welcome email sent', { userId: data.userId, messageId });
	return { messageId };
}
