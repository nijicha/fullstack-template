import type { Job } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';
import { sendWelcomeEmail } from '../src/jobs/send-welcome-email.ts';
import type { Logger } from '../src/logger.ts';
import type { Mailer } from '../src/mailer.ts';
import { createProcessor } from '../src/processor.ts';

const silentLogger: Logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
const payload = { userId: 'user_1', email: 'bob@example.com', name: '  Bob ' };

describe('send-welcome-email', () => {
	it('sends a personalised email and logs the message id', async () => {
		const send = vi.fn<Mailer['send']>().mockResolvedValue({ messageId: 'msg_1' });

		const result = await sendWelcomeEmail(payload, { mailer: { send }, logger: silentLogger });

		expect(result).toEqual({ messageId: 'msg_1' });
		expect(send).toHaveBeenCalledWith(
			expect.objectContaining({
				to: 'bob@example.com',
				subject: 'Welcome aboard!',
				text: expect.stringContaining('Hi Bob,'),
			}),
		);
		expect(silentLogger.info).toHaveBeenCalledWith('welcome email sent', { userId: 'user_1', messageId: 'msg_1' });
	});

	it('propagates mailer failures so BullMQ retries the job', async () => {
		const send = vi.fn<Mailer['send']>().mockRejectedValue(new Error('SMTP down'));
		await expect(sendWelcomeEmail(payload, { mailer: { send }, logger: silentLogger })).rejects.toThrow('SMTP down');
	});

	it('processor validates the payload before running the handler', async () => {
		const send = vi.fn<Mailer['send']>();
		const process = createProcessor({ mailer: { send }, logger: silentLogger });
		const badJob = { name: 'send-welcome-email', data: { userId: 'u', email: 'not-an-email', name: 'x' } };

		await expect(process(badJob as Job)).rejects.toThrow();
		expect(send).not.toHaveBeenCalled();
	});
});
