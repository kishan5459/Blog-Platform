import redis from '@/lib/redis';
import { logger } from '@/lib/winston';

const TTL_SECONDS = 300;

/**
 * Return the cached value for `key`, or load and cache it.
 * The cache is best effort: if Redis is down the value still comes from the database.
 */
export async function cached<T>(
  key: string,
  load: () => Promise<T>,
): Promise<T> {
  try {
    const hit = await redis.get(key);
    if (hit) return JSON.parse(hit) as T;
  } catch (err) {
    logger.warn('Cache read failed', { key, err: String(err) });
  }

  const value = await load();

  // Missing documents are not cached, so they appear as soon as they are created
  if (value !== null) {
    try {
      await redis.set(key, JSON.stringify(value), 'EX', TTL_SECONDS);
    } catch (err) {
      logger.warn('Cache write failed', { key, err: String(err) });
    }
  }
  return value;
}

/** Delete every key that starts with one of the prefixes. */
export async function clearCache(...prefixes: string[]): Promise<void> {
  try {
    for (const prefix of prefixes) {
      let cursor = '0';
      do {
        const [next, keys] = await redis.scan(
          cursor,
          'MATCH',
          `${prefix}*`,
          'COUNT',
          100,
        );
        cursor = next;
        if (keys.length) await redis.del(...keys);
      } while (cursor !== '0');
    }
  } catch (err) {
    logger.warn('Cache clear failed', { prefixes, err: String(err) });
  }
}
