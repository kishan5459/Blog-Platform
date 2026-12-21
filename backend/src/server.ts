import app from '@/app';
import config, { assertConfig } from '@/config';
import { connectToDatabase, disconnectFromDatabase } from '@/lib/mongoose';
import redis from '@/lib/redis';
import { logger, logtail } from '@/lib/winston';

const start = async () => {
  assertConfig();
  await connectToDatabase();
  // Not fatal: ioredis keeps reconnecting and the API works without the cache
  await redis.connect().catch(() => logger.warn('Starting without Redis'));

  const server = app.listen(config.PORT, () =>
    logger.info(`Server running on port ${config.PORT}`),
  );

  // Kubernetes sends SIGTERM: finish open requests, then exit
  const shutdown = (signal: string) => {
    logger.info(`${signal} received, shutting down`);
    setTimeout(() => process.exit(1), 10_000).unref();
    server.close(async () => {
      await disconnectFromDatabase();
      redis.disconnect();
      await logtail?.flush();
      process.exit(0);
    });
    server.closeIdleConnections();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
};

start().catch((err) => {
  logger.error('Failed to start the server', { err: String(err) });
  process.exitCode = 1;
  setTimeout(() => process.exit(1), 500); // let the log line flush
});
