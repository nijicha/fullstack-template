import { z } from 'zod';

/** Single queue for app jobs; add more queues here if jobs need separate scaling. */
export const QUEUE_NAME = 'app' as const;

/**
 * Job name -> payload schema. This is the contract between producers (API)
 * and consumers (worker). Add a job here and both sides fail to compile until updated.
 */
export const jobSchemas = {
	'send-welcome-email': z.object({
		userId: z.string().min(1),
		email: z.email(),
		name: z.string(),
	}),
	'send-verification-email': z.object({
		email: z.email(),
		name: z.string(),
		url: z.url(),
	}),
	'send-password-reset-email': z.object({
		email: z.email(),
		name: z.string(),
		url: z.url(),
	}),
} as const;

/**
 * Jobs whose payload holds a one-time secret (a verification or reset link).
 * They are deleted from Redis as soon as they finish, and handlers never log the payload.
 */
export const sensitiveJobs: ReadonlySet<string> = new Set<JobName>([
	'send-verification-email',
	'send-password-reset-email',
]);

export type JobName = keyof typeof jobSchemas;
export type JobPayload<N extends JobName> = z.infer<(typeof jobSchemas)[N]>;
export type JobPayloads = { [N in JobName]: JobPayload<N> };

export function isJobName(name: string): name is JobName {
	return Object.hasOwn(jobSchemas, name);
}

export function parseJobPayload<N extends JobName>(name: N, data: unknown): JobPayload<N> {
	return jobSchemas[name].parse(data) as JobPayload<N>;
}

/** Like parseJobPayload but returns a result. Error text lists paths and rules only, never payload values. */
export function safeParseJobPayload<N extends JobName>(
	name: N,
	data: unknown,
): { success: true; data: JobPayload<N> } | { success: false; error: string } {
	const result = jobSchemas[name].safeParse(data);
	if (result.success) return { success: true, data: result.data as JobPayload<N> };
	return {
		success: false,
		error: result.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; '),
	};
}
