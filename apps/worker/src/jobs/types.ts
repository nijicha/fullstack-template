import type { Logger } from '../logger.ts';
import type { Mailer } from '../mailer.ts';

export interface JobDeps {
	mailer: Mailer;
	logger: Logger;
}

export interface JobContext {
	/** Stable across retries of the same job; used as the email idempotency key. */
	jobId: string;
}
