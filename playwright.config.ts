import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  use: {
    baseURL: 'http://localhost:4173/todo-app/',
    colorScheme: 'light',
  },
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://localhost:4173/todo-app/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
