import { GenericContainer, StartedTestContainer, Wait } from 'testcontainers';
import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';

import {
  RedisContainer,
  type StartedRedisContainer,
} from '@testcontainers/redis';
import dotenv from 'dotenv';

const ENV_FILE = '.env.test.local';
dotenv.config({ path: ENV_FILE });

export interface InfraContainers {
  postgres?: StartedPostgreSqlContainer;
  redis?: StartedRedisContainer;
  rustfs?: StartedTestContainer;
}

export async function startPostgresContainer() {
  const container = await new PostgreSqlContainer('postgres:18-alpine')
    .withDatabase(process.env.POSTGRES_DB!)
    .withUsername(process.env.POSTGRES_USER!)
    .withPassword(process.env.POSTGRES_PASSWORD!)
    .start();

  process.env.DATABASE_URL = container.getConnectionUri();

  return container;
}

export async function startRedisContainer() {
  const container = await new RedisContainer('redis:7-alpine').start();

  process.env.REDIS_HOST = container.getHost();
  process.env.REDIS_PORT = String(container.getPort());

  return container;
}

export async function startRustfsContainer(): Promise<StartedTestContainer> {
  const container = await new GenericContainer('rustfs/rustfs:1.0.7')
    .withEnvironment({
      RUSTFS_ACCESS_KEY: process.env.RUSTFS_ACCESS_KEY!,
      RUSTFS_SECRET_KEY: process.env.RUSTFS_SECRET_KEY!,
      RUSTFS_VOLUMES: '/data',
      RUSTFS_ADDRESS: '0.0.0.0:9000',
      RUSTFS_CONSOLE_ENABLE: 'false',
    })
    .withExposedPorts(9000)
    .withWaitStrategy(Wait.forHttp('/health', 9000))
    .start();

  const host = container.getHost();
  const port = container.getMappedPort(9000);

  process.env.RUSTFS_ENDPOINT = host;
  process.env.RUSTFS_API_PORT = String(port);

  return container;
}

export async function stopContainers({
  postgres,
  redis,
  rustfs,
}: InfraContainers) {
  await Promise.all(
    [postgres, redis, rustfs]
      .filter(
        (container): container is StartedTestContainer =>
          container !== undefined,
      )
      .map((container) => container.stop({ removeVolumes: true })),
  );
}
