import { type JobsOptions, Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import { type JobName, type JobPayload, type JobPayloads, parseJobPayload, QUEUE_NAME, sensitiveJobs } from './jobs.ts';

/** Retries with exponential backoff: 1s, 2s, 4s, 8s between 5 attempts. */
export const defaultJobOptions: JobsOptions = {
	attempts: 5,
	backoff: { type: 'exponential', delay: 1_000 },
	removeOnComplete: { age: 24 * 3600, count: 1_000 },
	removeOnFail: { age: 7 * 24 * 3600 },
};

/** Applied on top of the defaults for jobs carrying one-time links. */
const sensitiveJobOptions: JobsOptions = { removeOnComplete: true, removeOnFail: { age: 3600 } };

export type AppQueue = Queue<JobPayloads[JobName], unknown, JobName>;

export function createQueue(connection: Redis): AppQueue {
	return new Queue<JobPayloads[JobName], unknown, JobName>(QUEUE_NAME, { connection, defaultJobOptions });
}

/** The only way app code should enqueue: name and payload are checked against each other. */
export async function enqueue<N extends JobName>(
	queue: AppQueue,
	name: N,
	data: JobPayload<N>,
	opts?: JobsOptions,
): Promise<{ id: string }> {
	const options = sensitiveJobs.has(name) ? { ...sensitiveJobOptions, ...opts } : opts;
	const job = await queue.add(name, parseJobPayload(name, data), options);
	return { id: job.id ?? '' };
}

export type Enqueue = <N extends JobName>(name: N, data: JobPayload<N>) => Promise<{ id: string }>;
