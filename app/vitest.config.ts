import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

export default mergeConfig(viteConfig, defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.ts'],
    // Avoid running Playwright e2e specs under Vitest
    exclude: ['e2e/**', 'node_modules/**'],
    // Use vmThreads to avoid sandbox worker issues in this environment
    pool: 'vmThreads',
    // Enforce fast tests (see agent.md timeouts policy)
    testTimeout: 2000,
    hookTimeout: 2000,
    coverage: {
      enabled: false, // enable only in `npm run coverage`
      provider: 'v8',
      reporter: ['text', 'lcov'],
    },
  },
}));
