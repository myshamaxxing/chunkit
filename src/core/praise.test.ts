import { expect, test } from 'vitest';
import { chunksDoneToday, doneMessage } from './praise';
import { addChunk, finishChunk, newTask } from './tasks';

const MINUTE = 60_000;

test.each([
  [0, 'Done!'],
  [5000, 'Done in under a minute!'],
  [18.4 * MINUTE, 'Done! 18 min.'],
  [18 * MINUTE, 'Done! 18 min. Faster than last time!', 20 * MINUTE],
  [21 * MINUTE, 'Done! 21 min.', 20 * MINUTE], // slower is never pointed out
])('after %d ms it says "%s"', (spent, message, toBeat?: number) => {
  expect(doneMessage(spent, toBeat)).toBe(message);
});

test('chunks done today go by the local calendar day', () => {
  const task = newTask('Essay', 0);
  let tasks = ['A', 'B', 'C'].reduce((all, t) => addChunk(all, task.id, t, 0), [task]);
  const [a, b] = tasks[0]!.chunks.map((c) => c.id);
  tasks = finishChunk(tasks, a!, new Date(2026, 0, 1, 23, 59).getTime());
  tasks = finishChunk(tasks, b!, new Date(2026, 0, 2, 0, 1).getTime());
  expect(chunksDoneToday(tasks, new Date(2026, 0, 2, 9).getTime())).toBe(1);
  expect(chunksDoneToday(tasks, new Date(2026, 0, 3, 9).getTime())).toBe(0);
});
