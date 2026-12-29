import { expect, test } from 'vitest';
import { buildLog, formatClock } from './log';
import { addChunk, finishChunk, finishTask, newTask, startChunk, startTask } from './tasks';

const MINUTE = 60_000;

test('a big task has one row, with progress rounded down and all its time', () => {
  const task = newTask('Essay', 0);
  let tasks = startTask([task], task.id, 0);
  expect(buildLog(tasks, 0)[0]).toMatchObject({ percent: 0, status: 'In progress', chunks: [] });

  for (const title of ['Outline', 'Intro', 'Draft']) tasks = addChunk(tasks, task.id, title, 30, 2 * MINUTE);
  const [outline, intro] = tasks[0]!.chunks.map((c) => c.id);
  tasks = finishChunk(startChunk(tasks, outline!, 0), outline!, 10 * MINUTE);
  tasks = startChunk(tasks, intro!, 20 * MINUTE);

  expect(buildLog(tasks, 25 * MINUTE)).toMatchObject([{
    title: 'Essay', status: 'In progress', percent: 33, doneCount: 1,
    totalMs: 17 * MINUTE, ownMs: 2 * MINUTE,
    chunks: [
      { title: 'Outline', spentMs: 10 * MINUTE, state: 'done' },
      { title: 'Intro', spentMs: 5 * MINUTE, state: 'not done' },
      { title: 'Draft', spentMs: 0, state: 'not done' },
    ],
  }]);
});

test('unchunked big tasks go from 0% to 100%, and finished ones come last', () => {
  const [a, b] = [newTask('A', 0), newTask('B', 0)];
  const log = buildLog(finishTask([a, b], a.id, 5), 5);
  expect(log.map((r) => [r.title, r.percent, r.status])).toEqual([
    ['B', 0, 'Not started'],
    ['A', 100, 'Finished'],
  ]);
});

test.each([[0, '0:00'], [65_000, '1:05'], [3_665_000, '1:01:05']])('%d ms shows as %s', (ms, shown) => {
  expect(formatClock(ms)).toBe(shown);
});
