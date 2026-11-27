export interface Email {
	to: string;
	subject: string;
	text: string;
}

export interface Mailer {
	send(email: Email): Promise<{ messageId: string }>;
}

/** Dev mailer: logs instead of sending. Swap for a real provider behind the same interface. */
export function createConsoleMailer(log: (line: string) => void = console.log): Mailer {
	return {
		async send(email) {
			const messageId = crypto.randomUUID();
			log(`[mailer] to=${email.to} subject="${email.subject}" id=${messageId}`);
			return { messageId };
		},
	};
}
