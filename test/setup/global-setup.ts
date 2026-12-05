import { execSync } from 'node:child_process';
import {
  startPostgresContainer,
  startRedisContainer,
  startRustfsContainer,
  stopContainers,
  type InfraContainers,
} from 'test/infrastructure/containers';

const containers: InfraContainers = {};

export async function setup() {
  const [pg, redis, rustfs] = await Promise.allSettled([
    startPostgresContainer(),
    startRedisContainer(),
    startRustfsContainer(),
  ]);

  containers.postgres = pg.status === 'fulfilled' ? pg.value : undefined;
  containers.redis = redis.status === 'fulfilled' ? redis.value : undefined;
  containers.rustfs = rustfs.status === 'fulfilled' ? rustfs.value : undefined;

  const results = [pg, redis, rustfs];
  const failure = results.find((result) => result.status === 'rejected');

  if (failure?.status === 'rejected') {
    await stopContainers(containers);
    throw failure.reason;
  }

  try {
    execSync('pnpm exec prisma migrate deploy', {
      stdio: 'inherit',
      env: process.env,
    });
  } catch (error) {
    await stopContainers(containers);
    throw error;
  }
}

export async function teardown() {
  await stopContainers(containers);
}
