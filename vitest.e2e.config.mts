import { defineProject, mergeConfig } from 'vitest/config';
import sharedConfig from './vitest.shared.mjs';

export default mergeConfig(
  sharedConfig,
  defineProject({
    test: {
      name: 'e2e',
      include: ['test/**/*.e2e-spec.ts', 'src/**/*.e2e-spec.ts'],
      globalSetup: ['./test/setup/global-setup.ts'],
      fileParallelism: false,
      testTimeout: 30_000,
      hookTimeout: 30_000,
    },
  }),
);
