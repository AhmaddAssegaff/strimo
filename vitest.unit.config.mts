import { defineConfig, mergeConfig } from 'vitest/config';
import baseConfig from './vitest.config.mjs';

export default mergeConfig(
  baseConfig,
  defineConfig({
    test: {
      name: 'unit',
      include: ['src/**/*.spec.ts'],
      coverage: {
        enabled: true,
        provider: 'v8',
        reportOnFailure: false,
        reportsDirectory: './coverage',
        reporter: ['text', 'html'],
        include: [
          './src/modules/**/*.ts',
          './src/core/**/*.ts',
          './src/infra/**/*.ts',
          './src/health/**/*.ts',
        ],
        exclude: [
          './src/**/*.spec.ts',
          './src/**/*.integration.ts',
          './src/**/*.repository.ts',
          './src/**/*.module.ts',
          './src/**/*.interface.ts',
          './src/**/*.dto.ts',
        ],
      },
    },
  }),
);
