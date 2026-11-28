import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    globals: true,
    reporters: ['tree'],
    isolate: false,
    environment: 'node',
  },
});
