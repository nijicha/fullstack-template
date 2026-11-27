import IORedis, { type Redis } from 'ioredis';

/**
 * BullMQ requires `maxRetriesPerRequest: null` on worker connections (it throws otherwise).
 * Producers fail fast instead so an HTTP request doesn't hang while Redis is down.
 */
export function createRedisConnection(redisUrl: string, role: 'worker' | 'producer'): Redis {
	return new IORedis(redisUrl, {
		maxRetriesPerRequest: role === 'worker' ? null : 1,
		enableOfflineQueue: role === 'worker',
	});
}
