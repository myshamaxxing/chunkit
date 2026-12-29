import { expect, test } from 'vitest';
import { chunksDoneToday, doneMessage } from './praise';
import { addChunk, finishChunk, newTask } from './tasks';

const MINUTE = 60_000;

test.each([
  [18 * MINUTE, 30, 'Done in 18 min. You beat it by 12!'],
  [29.5 * MINUTE, 30, 'Done in 30 min. You beat it!'],
  [30 * MINUTE, 30, 'Done in 30 min. You beat it!'],
  [5000, 30, 'Done in under a minute. You beat it by 29!'],
  [41 * MINUTE, 30, 'Done! 41 min.'],
  [41 * MINUTE, null, 'Done! 41 min.'],
  [0, 30, 'Done!'],
])('%d ms against a limit of %s says "%s"', (spent, limit, message) => {
  expect(doneMessage(spent, limit)).toBe(message);
});

test('chunks done today go by the local calendar day', () => {
  const task = newTask('Essay', 0);
  let tasks = ['A', 'B', 'C'].reduce((all, t) => addChunk(all, task.id, t, 10, 0), [task]);
  const [a, b] = tasks[0]!.chunks.map((c) => c.id);
  tasks = finishChunk(tasks, a!, new Date(2026, 0, 1, 23, 59).getTime());
  tasks = finishChunk(tasks, b!, new Date(2026, 0, 2, 0, 1).getTime());
  expect(chunksDoneToday(tasks, new Date(2026, 0, 2, 9).getTime())).toBe(1);
  expect(chunksDoneToday(tasks, new Date(2026, 0, 3, 9).getTime())).toBe(0);
});
