import type { JobPayload } from '@stack/queue';
import type { Logger } from '../logger.ts';
import type { Mailer } from '../mailer.ts';

export interface SendWelcomeEmailDeps {
	mailer: Mailer;
	logger: Logger;
}

/** Plain function: no BullMQ types, so it's trivially unit-testable. Throwing triggers a retry. */
export async function sendWelcomeEmail(data: JobPayload<'send-welcome-email'>, deps: SendWelcomeEmailDeps) {
	const greeting = data.name.trim() ? `Hi ${data.name.trim()},` : 'Hi,';
	const { messageId } = await deps.mailer.send({
		to: data.email,
		subject: 'Welcome aboard!',
		text: `${greeting}\n\nThanks for signing up. Create your first project to get started.\n`,
	});
	deps.logger.info('welcome email sent', { userId: data.userId, messageId });
	return { messageId };
}
