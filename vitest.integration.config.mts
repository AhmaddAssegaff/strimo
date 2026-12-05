import { defineConfig, mergeConfig } from 'vitest/config';
import baseConfig from './vitest.config.mjs';

export default mergeConfig(
  baseConfig,
  defineConfig({
    test: {
      name: 'integration',
      include: ['./src/**/*.integration.ts'],
      globalSetup: ['./test/setup/global-setup.ts'],
      testTimeout: 30_000,
      hookTimeout: 30_000,
    },
  }),
);
