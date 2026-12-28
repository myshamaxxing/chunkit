import { expect, test as base } from 'vitest';
import { openApp } from './app';

/** Gives each test its own fresh copy of the extension, and fails it if a page crashes. */
export const test = base.extend<{ app: Awaited<ReturnType<typeof openApp>> }>({
  app: async ({}, use) => {
    const app = await openApp();
    try {
      await use(app);
      expect(app.pageErrors).toEqual([]);
    } finally {
      await app.close();
    }
  },
});
