import { defineConfig, mergeConfig } from 'vitest/config';
import baseConfig from './vitest.config.mjs';

export default mergeConfig(
  baseConfig,
  defineConfig({
    resolve: {
      tsconfigPaths: true,
    },
    test: {
      name: 'e2e',
      globals: true,
      environment: 'node',
      include: ['./**/*.e2e-spec.ts'],
      globalSetup: ['test/setup/global-setup.ts'],
      fileParallelism: false,
      testTimeout: 30_000,
      hookTimeout: 30_000,
    },
  }),
);
