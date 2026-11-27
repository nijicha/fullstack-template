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
} as const;

export type JobName = keyof typeof jobSchemas;
export type JobPayload<N extends JobName> = z.infer<(typeof jobSchemas)[N]>;
export type JobPayloads = { [N in JobName]: JobPayload<N> };

export function isJobName(name: string): name is JobName {
	return Object.hasOwn(jobSchemas, name);
}

export function parseJobPayload<N extends JobName>(name: N, data: unknown): JobPayload<N> {
	return jobSchemas[name].parse(data) as JobPayload<N>;
}
