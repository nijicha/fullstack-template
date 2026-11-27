import type { Resend } from 'resend';

export interface Email {
	to: string;
	subject: string;
	text: string;
	html?: string;
}

export interface SendOptions {
	/** Same key = same email. Pass the job id so a retried job never sends twice. */
	idempotencyKey?: string;
}

export interface Mailer {
	send(email: Email, options?: SendOptions): Promise<{ messageId: string }>;
}

/** A send failure. `permanent` means retrying cannot help (bad address, bad API key…). */
export class MailError extends Error {
	override name = 'MailError';
	constructor(
		message: string,
		readonly permanent: boolean,
		readonly code?: string,
	) {
		super(message);
	}
}

/**
 * Logs instead of sending. With `showBody` (development) the body is printed so
 * verification and reset links can be clicked from the terminal; never enable it in production.
 */
export function createConsoleMailer({
	showBody = false,
	log = console.log,
}: {
	showBody?: boolean;
	log?: (line: string) => void;
} = {}): Mailer {
	return {
		async send(email) {
			const messageId = crypto.randomUUID();
			log(`[mailer:console] to=${email.to} subject="${email.subject}" id=${messageId}`);
			if (showBody) log(`[mailer:console] ----\n${email.text}\n[mailer:console] ----`);
			return { messageId };
		},
	};
}

/** Resend error codes where a retry will get the same answer. Everything else is retried with backoff. */
const PERMANENT_RESEND_ERRORS = new Set([
	'validation_error',
	'missing_required_field',
	'invalid_parameter',
	'invalid_from_address',
	'invalid_attachment',
	'missing_api_key',
	'invalid_api_key',
	'restricted_api_key',
	'invalid_access',
	'invalid_region',
	'security_error',
	'not_found',
	'method_not_allowed',
	'invalid_idempotency_key',
	'invalid_idempotent_request',
]);

type ResendEmails = Pick<Resend['emails'], 'send'>;

export function createResendMailer({ client, from }: { client: { emails: ResendEmails }; from: string }): Mailer {
	return {
		async send(email, options = {}) {
			const { data, error } = await client.emails.send(
				{ from, to: email.to, subject: email.subject, text: email.text, ...(email.html ? { html: email.html } : {}) },
				options.idempotencyKey ? { idempotencyKey: options.idempotencyKey } : undefined,
			);
			if (error) {
				throw new MailError(
					`Resend ${error.name}: ${error.message}`,
					PERMANENT_RESEND_ERRORS.has(error.name),
					error.name,
				);
			}
			return { messageId: data.id };
		},
	};
}
