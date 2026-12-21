import Redis from 'ioredis';

import config from '@/config';
import { logger } from '@/lib/winston';

const redis = new Redis(config.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: 1, // the cache is optional, so requests must not wait for it
  enableOfflineQueue: false,
  retryStrategy: (times) => Math.min(times * 200, 2000),
});

redis.on('connect', () => logger.info('Connected to Redis'));
redis.on('error', (err) => logger.error('Redis error', { err: err.message }));

export default redis;
