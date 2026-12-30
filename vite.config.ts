import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  test: { include: ['tests/{data,engine}/**/*.test.ts'] },
});
