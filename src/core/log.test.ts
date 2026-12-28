import { expect, test } from 'vitest';
import { buildLog, formatClock, timeRatio } from './log';
import { addChunk, finishChunk, newTask, startChunk } from './tasks';

const MINUTE = 60_000;

test('the log lists timed, finished chunks, newest first, and how they compare to the goal', () => {
  const task = newTask('Essay', 0);
  let tasks = ['Outline', 'Intro', 'Never timed', 'Not done'].reduce(
    (all, title) => addChunk(all, task.id, title, 30), [task],
  );
  const [outline, intro, untimed, unfinished] = tasks[0]!.chunks.map((c) => c.id);

  tasks = finishChunk(startChunk(tasks, outline!, 0), outline!, 10 * MINUTE);
  tasks = finishChunk(startChunk(tasks, intro!, 20 * MINUTE), intro!, 40 * MINUTE);
  tasks = finishChunk(tasks, untimed!, 41 * MINUTE);
  tasks = startChunk(tasks, unfinished!, 42 * MINUTE);

  const log = buildLog(tasks);
  expect(log.map((e) => [e.chunkTitle, e.actualMs])).toEqual([
    ['Intro', 20 * MINUTE],
    ['Outline', 10 * MINUTE],
  ]);
  expect(timeRatio(log)).toBe(0.5); // 30 minutes used out of 60
});

test('there is no average before anything is finished', () => {
  expect(timeRatio([])).toBeNull();
});

test.each([[0, '0:00'], [65_000, '1:05'], [3_665_000, '1:01:05']])('%d ms shows as %s', (ms, shown) => {
  expect(formatClock(ms)).toBe(shown);
});
