import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      './vitest.unit.config.mts',
      './vitest.integration.config.mts',
      './vitest.e2e.config.mts',
    ],
    coverage: {
      enabled: false,
      provider: 'v8',
      reportOnFailure: false,
      reportsDirectory: './coverage',
      reporter: ['text', 'html'],
      include: [
        'src/modules/**/*.ts',
        'src/core/**/*.ts',
        'src/infra/**/*.ts',
        'src/health/**/*.ts',
      ],
      exclude: [
        'src/**/*.spec.ts',
        'src/**/*.integration.ts',
        'src/**/*.e2e-spec.ts',
        'src/**/*.repository.ts',
        'src/**/*.module.ts',
        'src/**/*.interface.ts',
        'src/**/*.dto.ts',
        'src/**/dto/**',
      ],
    },
  },
});
