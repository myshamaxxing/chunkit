import { expect, test } from 'vitest';
import { breakMinutes } from './flowtime';
import { currentRunMs, pause, start } from './stopwatch';

const MINUTE = 60_000;

test.each([[9, null], [10, 5], [25, 8], [50, 10], [90, 15], [300, 15]])(
  '%d minutes of work suits a break of %s', (worked, rest) => {
    expect(breakMinutes(worked * MINUTE)).toBe(rest);
  },
);

test('only the current stretch counts, not work from before a pause', () => {
  const fresh = { loggedMs: 0, runningSince: null };
  const paused = pause(start(fresh, 0), 40 * MINUTE);
  expect(currentRunMs(paused, 50 * MINUTE)).toBe(0);
  expect(currentRunMs(start(paused, 50 * MINUTE), 62 * MINUTE)).toBe(12 * MINUTE);
});
