import { defineProject, mergeConfig } from 'vitest/config';
import sharedConfig from './vitest.shared.mjs';

export default mergeConfig(
  sharedConfig,
  defineProject({
    test: {
      isolate: false,
      name: 'unit',
      include: ['src/**/*.spec.ts'],
    },
  }),
);
