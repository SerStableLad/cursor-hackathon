const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './e2e',
  webServer: {
    // Run only the frontend for smoke tests in constrained environments
    command: 'npm run dev:frontend',
    port: 5173,
    reuseExistingServer: !process.env.CI,
    timeout: 90_000,
    env: {
      // Minimal env to let Vite boot the providers without real secrets
      VITE_CLERK_PUBLISHABLE_KEY: 'pk_test_dummy',
      VITE_CONVEX_URL: 'http://127.0.0.1:4334', // convex dev default
    },
  },
  use: {
    baseURL: 'http://localhost:5173',
    headless: true,
  },
});
