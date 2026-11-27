import { loadEnv, workerEnv } from '@stack/config';
import { createRedisConnection, QUEUE_NAME } from '@stack/queue';
import { Worker } from 'bullmq';
import { createLogger } from './logger.ts';
import { createConsoleMailer } from './mailer.ts';
import { createProcessor } from './processor.ts';

const env = loadEnv(workerEnv);
const logger = createLogger({ service: 'worker', pid: process.pid });
const connection = createRedisConnection(env.REDIS_URL, 'worker');

const worker = new Worker(QUEUE_NAME, createProcessor({ mailer: createConsoleMailer(), logger }), {
	connection,
	concurrency: env.WORKER_CONCURRENCY,
});

worker.on('active', (job) =>
	logger.info('job started', { jobId: job.id, name: job.name, attempt: job.attemptsMade + 1 }),
);
worker.on('completed', (job) => logger.info('job completed', { jobId: job.id, name: job.name }));
worker.on('failed', (job, error) => {
	const attempts = job?.opts.attempts ?? 1;
	const final = (job?.attemptsMade ?? 0) >= attempts;
	logger[final ? 'error' : 'warn'](final ? 'job failed permanently' : 'job failed, will retry', {
		jobId: job?.id,
		name: job?.name,
		attemptsMade: job?.attemptsMade,
		attempts,
		error: error.message,
	});
});
worker.on('error', (error) => logger.error('worker error', { error: error.message }));

logger.info('worker started', { queue: QUEUE_NAME, concurrency: env.WORKER_CONCURRENCY });

let closing = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
	process.on(signal, async () => {
		if (closing) return;
		closing = true;
		logger.info('shutting down; waiting for active jobs', { signal });
		await worker.close();
		connection.disconnect();
		process.exit(0);
	});
}
