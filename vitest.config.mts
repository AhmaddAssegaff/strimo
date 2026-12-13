import { defineConfig } from 'vitest/config';

const isUnitOnly = process.argv.includes('unit');

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    globals: true,
    environment: 'node',
    globalSetup: isUnitOnly ? [] : ['./test/setup/global-setup.ts'],
    reporters: ['tree'],
    projects: [
      {
        extends: true,
        test: {
          isolate: false,
          name: 'unit',
          include: ['src/**/*.unit.spec.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['src/**/*.integration.spec.ts'],
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 30_000,
        },
      },
      {
        extends: true,
        test: {
          name: 'e2e',
          include: ['**/*.e2e.spec.ts'],
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 30_000,
        },
      },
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
      ],
    },
  },
});
