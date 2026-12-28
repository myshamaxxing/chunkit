import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      // Fast: the app's rules, no browser. `npm test`
      { test: { name: 'rules', include: ['src/**/*.test.ts'] } },
      // Slower: the built extension in a hidden, temporary Chrome. `npm run test:browser`
      {
        test: {
          name: 'browser',
          include: ['e2e/**/*.test.ts'],
          testTimeout: 30_000,
          hookTimeout: 30_000,
        },
      },
    ],
  },
});
