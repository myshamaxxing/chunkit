import { expect, test } from 'vitest';
import { upgradeToV2 } from './migrate';
import { isCheckWaiting } from './stopwatch';

const essay = (minutes: object) => ({
  id: 't', title: 'Essay', titleSettled: true, createdAt: 1, details: 'Write 1500 words',
  suggestions: [{ id: 's', title: 'Intro', ...minutes }],
  chunks: [
    { id: 'a', title: 'Outline', ...minutes, loggedMs: 5000, runningSince: null, doneAt: 9 },
    { id: 'b', title: 'Draft', ...minutes, loggedMs: 7000, runningSince: 20, paused: false, doneAt: null },
  ],
});

const NEW = { loggedMs: 0, runningSince: null, finishedAt: null };
const NOW = 1000;

test('tasks saved before the update keep everything, with the estimate now called a time limit', () => {
  const [task] = upgradeToV2([essay({ estimateMin: 45 })], NOW);
  expect(task).toMatchObject({ ...essay({ timeLimitMin: 45 }), ...NEW });
  expect(JSON.stringify(task)).not.toContain('estimate');
});

test('a task whose chunks are all done is not finished automatically', () => {
  const old = essay({ estimateMin: 45 });
  const [task] = upgradeToV2([{ ...old, chunks: old.chunks.slice(0, 1) }], NOW);
  expect(task!.finishedAt).toBeNull();
});

test('a stopwatch left running through the update still gets asked about', () => {
  const draft = upgradeToV2([essay({ estimateMin: 45 })], NOW)[0]!.chunks[1]!;
  expect(isCheckWaiting(draft, NOW)).toBe(false);
  expect(isCheckWaiting(draft, 91 * 60_000)).toBe(true);
});

test('tasks that were already updated are left alone', () => {
  const once = upgradeToV2([essay({ estimateMin: 45 })], NOW);
  expect(upgradeToV2(once, NOW + 5000)).toEqual(once);
});
