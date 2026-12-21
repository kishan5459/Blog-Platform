import { spawn } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const PORT = '3957';

/** Start the real server process and wait for a log line. */
const start = (env: Record<string, string>) => {
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
    env: { ...process.env, NODE_ENV: 'development', PORT, ...env },
  });
  let output = '';
  const exited = new Promise<number | null>((resolve) =>
    child.on('exit', resolve),
  );
  const seen = (text: string) =>
    new Promise<void>((resolve, reject) => {
      const check = (chunk: Buffer) => {
        output += chunk;
        if (output.includes(text)) resolve();
      };
      child.stdout.on('data', check);
      child.stderr.on('data', check);
      child.on('exit', () => reject(new Error(output)));
    });
  return { child, exited, seen };
};

describe('server process', () => {
  it('starts without Redis, serves requests and stops cleanly on SIGTERM', async () => {
    const server = start({ REDIS_URL: 'redis://127.0.0.1:1' });
    try {
      await server.seen('Server running');
      expect((await fetch(`http://127.0.0.1:${PORT}/api/ready`)).status).toBe(
        200,
      );
      expect(
        (await fetch(`http://127.0.0.1:${PORT}/api/v1/blogs`)).status,
      ).toBe(200);
      server.child.kill('SIGTERM');
      expect(await server.exited).toBe(0);
    } finally {
      server.child.kill('SIGKILL');
    }
  }, 30_000);

  it('exits with an error when a setting is missing', async () => {
    const server = start({ JWT_ACCESS_SECRET: '' });
    await server.seen('Missing environment variables: JWT_ACCESS_SECRET');
    expect(await server.exited).toBe(1);
  }, 30_000);
});
