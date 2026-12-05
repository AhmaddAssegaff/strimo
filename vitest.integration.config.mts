import { defineProject, mergeConfig } from 'vitest/config';
import sharedConfig from './vitest.shared.mjs';

export default mergeConfig(
  sharedConfig,
  defineProject({
    test: {
      name: 'integration',
      include: ['src/**/*.integration.ts'],
      globalSetup: ['./test/setup/global-setup.ts'],
      fileParallelism: false,
      testTimeout: 30_000,
      hookTimeout: 30_000,
    },
  }),
);
