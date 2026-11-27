import type { Job } from 'bullmq';
import { UnrecoverableError } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';
import { sendPasswordResetEmail } from '../src/jobs/send-auth-emails.ts';
import { sendWelcomeEmail } from '../src/jobs/send-welcome-email.ts';
import type { Logger } from '../src/logger.ts';
import { createConsoleMailer, createResendMailer, MailError, type Mailer } from '../src/mailer.ts';
import { createProcessor } from '../src/processor.ts';

const logger = (): Logger => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() });
const ctx = { jobId: 'job_1' };
const payload = { userId: 'user_1', email: 'bob@example.com', name: '  Bob ' };

describe('send-welcome-email', () => {
	it('sends a personalised email, keyed by job id so retries never double-send', async () => {
		const send = vi.fn<Mailer['send']>().mockResolvedValue({ messageId: 'msg_1' });
		const log = logger();

		const result = await sendWelcomeEmail(payload, { mailer: { send }, logger: log }, ctx);

		expect(result).toEqual({ messageId: 'msg_1' });
		expect(send).toHaveBeenCalledWith(
			expect.objectContaining({ to: 'bob@example.com', text: expect.stringContaining('Hi Bob,') }),
			{ idempotencyKey: 'job_1' },
		);
		expect(log.info).toHaveBeenCalledWith('welcome email sent', { userId: 'user_1', messageId: 'msg_1' });
	});

	it('propagates transient mailer failures so BullMQ retries the job', async () => {
		const send = vi.fn<Mailer['send']>().mockRejectedValue(new Error('network down'));
		await expect(sendWelcomeEmail(payload, { mailer: { send }, logger: logger() }, ctx)).rejects.toThrow(
			'network down',
		);
	});
});

describe('auth emails', () => {
	it('puts the reset link in the email but never in the logs', async () => {
		const url = 'https://app.example.com/api/auth/reset-password/secret-token';
		const send = vi.fn<Mailer['send']>().mockResolvedValue({ messageId: 'msg_2' });
		const log = logger();

		await sendPasswordResetEmail(
			{ email: 'bob@example.com', name: 'Bob', url },
			{ mailer: { send }, logger: log },
			ctx,
		);

		expect(send.mock.calls[0]?.[0].text).toContain(url);
		expect(JSON.stringify(vi.mocked(log.info).mock.calls)).not.toContain('secret-token');
	});
});

describe('processor', () => {
	const job = (data: unknown, name = 'send-welcome-email') =>
		({ id: '42', name, data, timestamp: 0 }) as unknown as Job;

	it('rejects an invalid payload without running the handler or retrying', async () => {
		const send = vi.fn<Mailer['send']>();
		const process = createProcessor({ mailer: { send }, logger: logger() });

		await expect(process(job({ userId: 'u', email: 'not-an-email', name: 'x' }))).rejects.toBeInstanceOf(
			UnrecoverableError,
		);
		expect(send).not.toHaveBeenCalled();
	});

	it('stops retrying on a permanent mail error', async () => {
		const send = vi.fn<Mailer['send']>().mockRejectedValue(new MailError('bad from address', true));
		const process = createProcessor({ mailer: { send }, logger: logger() });
		await expect(process(job(payload))).rejects.toBeInstanceOf(UnrecoverableError);
	});
});

describe('mailers', () => {
	it('Resend mailer maps permanent and transient errors', async () => {
		const failWith = (name: string) => ({
			emails: {
				send: vi.fn().mockResolvedValue({ data: null, error: { name, message: name, statusCode: 400 }, headers: null }),
			},
		});
		const email = { to: 'a@example.com', subject: 's', text: 't' };

		const bad = createResendMailer({ client: failWith('invalid_from_address'), from: 'x@example.com' });
		await expect(bad.send(email)).rejects.toMatchObject({ permanent: true, code: 'invalid_from_address' });

		const limited = createResendMailer({ client: failWith('rate_limit_exceeded'), from: 'x@example.com' });
		await expect(limited.send(email)).rejects.toMatchObject({ permanent: false });
	});

	it('Resend mailer passes the idempotency key and returns the message id', async () => {
		const send = vi.fn().mockResolvedValue({ data: { id: 'em_1' }, error: null, headers: null });
		const mailer = createResendMailer({ client: { emails: { send } }, from: 'App <no-reply@example.com>' });

		await expect(
			mailer.send({ to: 'a@example.com', subject: 's', text: 't' }, { idempotencyKey: 'job_9' }),
		).resolves.toEqual({
			messageId: 'em_1',
		});
		expect(send).toHaveBeenCalledWith(
			expect.objectContaining({ from: 'App <no-reply@example.com>', to: 'a@example.com' }),
			{
				idempotencyKey: 'job_9',
			},
		);
	});

	it('console mailer hides bodies unless asked', async () => {
		const lines: string[] = [];
		await createConsoleMailer({ log: (l) => lines.push(l) }).send({
			to: 'a@example.com',
			subject: 's',
			text: 'secret link',
		});
		expect(lines.join('\n')).not.toContain('secret link');
	});
});
