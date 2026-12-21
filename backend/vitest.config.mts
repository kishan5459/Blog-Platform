import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Local containers from docker-compose.yml. The test files refuse any database not ending in "_test".
export default defineConfig({
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  test: {
    include: ['test/**/*.test.ts'],
    fileParallelism: false, // the files share one database
    env: {
      NODE_ENV: 'test',
      MONGO_URI: process.env.TEST_MONGO_URI ?? 'mongodb://127.0.0.1:27019',
      MONGO_DB_NAME: 'blog_test',
      REDIS_URL: process.env.TEST_REDIS_URL ?? 'redis://127.0.0.1:6381/3',
      JWT_ACCESS_SECRET: 'test-access-secret',
      JWT_REFRESH_SECRET: 'test-refresh-secret',
      ADMIN_EMAILS: 'admin@example.com',
      CORS_ORIGINS: 'https://blog.example.com',
      AUTH_RATE_LIMIT: '1000',
      RATE_LIMIT_PER_MINUTE: '10000',
      STORAGE_DRIVER: 'local',
      UPLOAD_DIR: '/tmp/blog-test-uploads',
      LOGTAIL_SOURCE_TOKEN: '',
      LOGTAIL_INGESTING_HOST: '',
    },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // server.ts is tested as a child process, which v8 coverage cannot see
      exclude: ['src/types/**', 'src/seed.ts', 'src/server.ts'],
      reporter: ['text', 'lcov'],
      thresholds: { lines: 80, functions: 80, statements: 80, branches: 75 },
    },
  },
});
