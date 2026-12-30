import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  use: { baseURL: 'http://localhost:4183', viewport: { width: 1280, height: 800 }, contextOptions: { reducedMotion: 'reduce' } },
  webServer: { command: 'npm run build && npx vite preview --port 4183 --strictPort', url: 'http://localhost:4183', reuseExistingServer: false },
});
