import type { JobPayload } from '@app/queue';
import { passwordResetEmail, verificationEmail } from '../emails.ts';
import type { JobContext, JobDeps } from './types.ts';

// These payloads contain one-time links: log the outcome, never the URL.

export async function sendVerificationEmail(
	data: JobPayload<'send-verification-email'>,
	deps: JobDeps,
	ctx: JobContext,
) {
	const { messageId } = await deps.mailer.send(verificationEmail(data.email, data.name, data.url), {
		idempotencyKey: ctx.jobId,
	});
	deps.logger.info('verification email sent', { messageId });
	return { messageId };
}

export async function sendPasswordResetEmail(
	data: JobPayload<'send-password-reset-email'>,
	deps: JobDeps,
	ctx: JobContext,
) {
	const { messageId } = await deps.mailer.send(passwordResetEmail(data.email, data.name, data.url), {
		idempotencyKey: ctx.jobId,
	});
	deps.logger.info('password reset email sent', { messageId });
	return { messageId };
}
