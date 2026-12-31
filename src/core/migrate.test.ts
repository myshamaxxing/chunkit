import { expect, test } from 'vitest';
import { upgradeToV3 } from './migrate';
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

test.each([
  ['the first version', { estimateMin: 45 }],
  ['the version with time limits', { timeLimitMin: 45, fromAi: true }],
])('tasks from %s keep everything except the time limit', (_, old) => {
  const [task] = upgradeToV3([essay(old)], NOW);
  expect(task).toMatchObject({ ...essay({}), ...NEW });
  expect(JSON.stringify(task)).not.toMatch(/estimate|limit|fromAi/i);
});

test('finished tasks stay finished, and time already spent stays', () => {
  const old = { ...essay({ timeLimitMin: 45 }), loggedMs: 800, finishedAt: 900 };
  expect(upgradeToV3([old], NOW)[0]).toMatchObject({ loggedMs: 800, finishedAt: 900 });
});

test('a task whose chunks are all done is not finished automatically', () => {
  const old = essay({ estimateMin: 45 });
  const [task] = upgradeToV3([{ ...old, chunks: old.chunks.slice(0, 1) }], NOW);
  expect(task!.finishedAt).toBeNull();
});

test('a stopwatch left running through the update still gets asked about', () => {
  const draft = upgradeToV3([essay({ estimateMin: 45 })], NOW)[0]!.chunks[1]!;
  expect(isCheckWaiting(draft, NOW)).toBe(false);
  expect(isCheckWaiting(draft, 61 * 60_000)).toBe(true);
});

test('tasks that were already updated are left alone', () => {
  const once = upgradeToV3([essay({ estimateMin: 45 })], NOW);
  expect(upgradeToV3(once, NOW + 5000)).toEqual(once);
});
