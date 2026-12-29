import { describe, expect, test } from 'vitest';
import { buildLog, totalMs } from './log';
import {
  acceptSuggestions, addChunk, applyPlan, chunksLeft, deleteChunk, deleteTask, editChunk, endUndo,
  findCurrent, findRunning, finishChunk, finishTask, newTask, pause, recoverAfterRestart, renameTask,
  reopenChunk, setDetails, startChunk, startTask, undoFinish,
} from './tasks';
import type { Task } from './types';

const NOW = 1_000_000;
const MINUTE = 60_000;

/** A big task with a chunk for each title, 10 minutes each. */
function essayWith(...titles: string[]): Task[] {
  const task = newTask('Essay', NOW);
  return titles.reduce((tasks, title) => addChunk(tasks, task.id, title, 10, NOW), [task]);
}
const id = (tasks: Task[], title: string) =>
  tasks.flatMap((t) => t.chunks).find((c) => c.title === title)!.id;
const states = (tasks: Task[]) => buildLog(tasks, NOW)[0]!.chunks.map((c) => c.state);

describe('timing a big task with no chunks', () => {
  test('works like a chunk, and only one thing runs at a time', () => {
    const lonely = newTask('Laundry', NOW);
    let tasks = [lonely, ...essayWith('Outline')];
    tasks = startTask(tasks, lonely.id, NOW);
    expect(findCurrent(tasks)).toMatchObject({ chunk: null, limitMin: null, task: { title: 'Laundry' } });

    tasks = startChunk(tasks, id(tasks, 'Outline'), NOW + MINUTE);
    expect(findRunning(tasks)?.chunk?.title).toBe('Outline');
    expect(totalMs(tasks[0]!, NOW + 9 * MINUTE)).toBe(MINUTE);

    tasks = pause(startTask(tasks, lonely.id, NOW + 2 * MINUTE), lonely.id, NOW + 3 * MINUTE);
    expect(findRunning(tasks)).toBeNull();
    expect(findCurrent(tasks)?.task.title).toBe('Laundry');
    expect(totalMs(tasks[0]!, NOW + 9 * MINUTE)).toBe(2 * MINUTE);

    tasks = finishTask(tasks, lonely.id, NOW + 4 * MINUTE);
    expect(tasks[0]!.finishedAt).toBe(NOW + 4 * MINUTE);
    expect(findCurrent(tasks)).toBeNull();
  });

  test('its first chunks stop it and keep its time, and then only chunks can be started', () => {
    let tasks = essayWith();
    const task = tasks[0]!;
    tasks = addChunk(startTask(tasks, task.id, NOW), task.id, 'Outline', 10, NOW + 5 * MINUTE);
    expect(findCurrent(tasks)).toBeNull();
    expect(startTask(tasks, task.id, NOW)).toBe(tasks);

    tasks = startChunk(tasks, id(tasks, 'Outline'), NOW + 6 * MINUTE);
    expect(totalMs(tasks[0]!, NOW + 8 * MINUTE)).toBe(7 * MINUTE);
  });

  test('dismissing suggestions does not stop it', () => {
    const [task] = essayWith();
    const tasks = acceptSuggestions(startTask([task!], task!.id, NOW), task!.id, [], NOW + MINUTE);
    expect(findRunning(tasks)).not.toBeNull();
  });

  test('a browser restart pauses it and counts at most 120 minutes of that run', () => {
    const [task] = essayWith();
    let tasks = startTask([{ ...task!, loggedMs: 30 * MINUTE }], task!.id, NOW);
    tasks = recoverAfterRestart(tasks, NOW + 900 * MINUTE);
    expect(tasks[0]).toMatchObject({ loggedMs: 150 * MINUTE, runningSince: null, paused: true });
  });
});

describe('finishing a big task', () => {
  test('happens when the last remaining chunk is done', () => {
    let tasks = essayWith('Outline', 'Intro');
    tasks = finishChunk(tasks, id(tasks, 'Outline'), NOW);
    expect(tasks[0]!.finishedAt).toBeNull();
    tasks = finishChunk(tasks, id(tasks, 'Intro'), NOW + 5);
    expect(tasks[0]!.finishedAt).toBe(NOW + 5);
  });

  test('never happens by removing a chunk', () => {
    let tasks = essayWith('Outline', 'Intro');
    tasks = finishChunk(tasks, id(tasks, 'Outline'), NOW);
    tasks = deleteChunk(tasks, id(tasks, 'Intro'));
    expect(tasks[0]!.finishedAt).toBeNull();
    expect(finishTask(tasks, tasks[0]!.id, NOW + 9)[0]!.finishedAt).toBe(NOW + 9);
  });

  test('can be done at any time, skipping chunks that were not done, and undo brings them back', () => {
    let tasks = essayWith('Outline', 'Intro', 'Draft');
    const taskId = tasks[0]!.id;
    tasks = finishChunk(tasks, id(tasks, 'Outline'), NOW);
    expect(chunksLeft(tasks[0]!)).toBe(2);

    tasks = startChunk(tasks, id(tasks, 'Intro'), NOW);
    tasks = finishTask(tasks, taskId, NOW + 3 * MINUTE);
    expect(findCurrent(tasks)).toBeNull();
    expect(states(tasks)).toEqual(['done', 'skipped', 'skipped']);
    expect(buildLog(tasks, NOW)[0]).toMatchObject({ percent: 100, totalMs: 3 * MINUTE });

    tasks = undoFinish(tasks, taskId);
    expect(states(tasks)).toEqual(['done', 'not done', 'not done']);
    expect(findRunning(tasks)).toBeNull();
  });

  test('locks it: nothing can be changed, only deleted', () => {
    let tasks = essayWith('Outline');
    const chunkId = id(tasks, 'Outline');
    const taskId = tasks[0]!.id;
    tasks = endUndo(finishChunk(tasks, chunkId, NOW));
    const attempts = [
      renameTask(tasks, taskId, 'X'), setDetails(tasks, taskId, 'X'),
      addChunk(tasks, taskId, 'X', 10, NOW), deleteChunk(tasks, chunkId),
      editChunk(tasks, chunkId, { title: 'X' }, NOW), reopenChunk(tasks, chunkId),
      startChunk(tasks, chunkId, NOW), startTask(tasks, taskId, NOW), undoFinish(tasks, taskId),
      finishTask(tasks, taskId, NOW + 9), finishChunk(tasks, chunkId, NOW + 9),
      applyPlan(tasks, taskId, { title: 'X', chunks: [{ title: 'X' }] }, 10),
    ];
    for (const after of attempts) expect(after).toEqual(tasks);
    expect(deleteTask(tasks, taskId)).toEqual([]);
  });

  test('can be undone, which reopens the chunk that finished it with the stopwatch stopped', () => {
    let tasks = essayWith('Outline', 'Intro');
    tasks = finishChunk(tasks, id(tasks, 'Outline'), NOW);
    const intro = id(tasks, 'Intro');
    tasks = finishChunk(startChunk(tasks, intro, NOW), intro, NOW + MINUTE);
    tasks = finishChunk(tasks, intro, NOW + MINUTE + 1); // a double tap changes nothing
    tasks = undoFinish(tasks, tasks[0]!.id);
    expect(tasks[0]!.finishedAt).toBeNull();
    expect(states(tasks)).toEqual(['done', 'not done']);
    expect(tasks[0]!.chunks[1]).toMatchObject({ loggedMs: MINUTE, runningSince: null });
  });

  test('can no longer be undone once something else is started', () => {
    const other = newTask('Laundry', NOW);
    let tasks = [...essayWith('Outline'), other];
    tasks = startTask(finishChunk(tasks, id(tasks, 'Outline'), NOW), other.id, NOW);
    expect(undoFinish(tasks, tasks[0]!.id)[0]!.finishedAt).toBe(NOW);
  });
});
