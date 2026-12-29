import { expect, test } from 'vitest';
import { targetShare } from './targetShare';
import { newTask } from './tasks';
import type { Chunk, Task } from './types';

const MINUTE = 60_000;
/** W: beaten. L: went over. Done in the order given, with a limit of 10 minutes. */
const history = (results: string, change: Partial<Chunk> = {}): Task[] => {
  const chunks = [...results].map((r, i): Chunk => ({
    id: String(i), title: r, timeLimitMin: 10, loggedMs: (r === 'W' ? 10 : 11) * MINUTE,
    runningSince: null, doneAt: i + 1, fromAi: true, ...change,
  }));
  return [{ ...newTask('Essay', 0), chunks: chunks.reverse() }]; // saved order doesn't matter
};

test.each([
  ['', 50], ['WWWW', 50],
  ['WWWWW', 60], ['WWLWW', 60], ['WWLLW', 40],
  ['WWWWWLLLLL', 50], ['LLLLLWWWWWWWW', 50],
  ['W'.repeat(40), 80], ['L'.repeat(40), 30],
])('after %s the target share is %d%%', (results, share) => {
  expect(targetShare(history(results))).toBe(share);
});

test.each<[string, Partial<Chunk>]>([
  ['added by hand or saved before the update', { fromAi: undefined }],
  ['never timed', { loggedMs: 0 }],
  ['not done', { doneAt: null }],
  ['forgotten', { forgotten: true }],
])('chunks that were %s do not count', (_, change) => {
  expect(targetShare(history('WWWWW', change))).toBe(50);
});
