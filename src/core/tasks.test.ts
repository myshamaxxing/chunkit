import { describe, expect, test } from 'vitest';
import {
  acceptSuggestions, addChunk, addDetails, applyPlan, findCurrent,
  findRunning, finishChunk, newTask, pause, recoverAfterRestart, renameTask,
  reopenChunk, startChunk,
} from './tasks';
import { totalMs } from './log';
import { elapsedMs } from './stopwatch';
import type { Chunk, Task } from './types';

const NOW = 1_000_000;
const MINUTE = 60_000;

/** One task called "Essay" with a chunk for each title. */
function essayWith(...titles: string[]): Task[] {
  const task = newTask('Essay', NOW);
  return titles.reduce((tasks, title) => addChunk(tasks, task.id, title, NOW), [task]);
}

function chunk(tasks: Task[], title: string): Chunk {
  const found = tasks.flatMap((t) => t.chunks).find((c) => c.title === title);
  if (!found) throw new Error(`No chunk called ${title}`);
  return found;
}

describe('stopwatch', () => {
  test('counts time while a chunk runs', () => {
    let tasks = essayWith('Outline');
    tasks = startChunk(tasks, chunk(tasks, 'Outline').id, NOW);
    expect(elapsedMs(chunk(tasks, 'Outline'), NOW + 5000)).toBe(5000);
  });

  test('does not count the time spent paused', () => {
    let tasks = essayWith('Outline');
    const { id } = chunk(tasks, 'Outline');
    tasks = startChunk(tasks, id, NOW);
    tasks = pause(tasks, id, NOW + 5000);
    tasks = startChunk(tasks, id, NOW + 60_000);
    expect(elapsedMs(chunk(tasks, 'Outline'), NOW + 62_000)).toBe(7000);
  });

  test('starting a chunk stops the one that was running and keeps its time', () => {
    let tasks = essayWith('Outline', 'Intro');
    tasks = startChunk(tasks, chunk(tasks, 'Outline').id, NOW);
    tasks = startChunk(tasks, chunk(tasks, 'Intro').id, NOW + 5000);
    expect(findRunning(tasks)?.chunk?.title).toBe('Intro');
    expect(elapsedMs(chunk(tasks, 'Outline'), NOW + 99_000)).toBe(5000);
  });

  test('pressing start twice does not restart the clock', () => {
    let tasks = essayWith('Outline');
    const { id } = chunk(tasks, 'Outline');
    tasks = startChunk(tasks, id, NOW);
    tasks = startChunk(tasks, id, NOW + 5000);
    expect(elapsedMs(chunk(tasks, 'Outline'), NOW + 8000)).toBe(8000);
  });
});

describe('the chunk kept on screen', () => {
  test('is still there after pausing', () => {
    let tasks = essayWith('Outline');
    const { id } = chunk(tasks, 'Outline');
    tasks = pause(startChunk(tasks, id, NOW), id, NOW + 5000);
    expect(findRunning(tasks)).toBeNull();
    expect(findCurrent(tasks)?.chunk?.title).toBe('Outline');
  });

  test('is replaced when another chunk starts, and does not come back when that one is done', () => {
    let tasks = essayWith('Outline', 'Intro', 'Draft');
    const outline = chunk(tasks, 'Outline').id;
    const intro = chunk(tasks, 'Intro').id;
    tasks = pause(startChunk(tasks, outline, NOW), outline, NOW + 5000);
    tasks = startChunk(tasks, intro, NOW + 6000);
    expect(findCurrent(tasks)?.chunk?.title).toBe('Intro');
    expect(findCurrent(finishChunk(tasks, intro, NOW + 7000))).toBeNull();
  });
});

describe('reopening the browser with a stopwatch left on', () => {
  test('pauses the chunk and counts at most 60 minutes of that run', () => {
    let tasks = essayWith('Outline');
    tasks = startChunk(tasks, chunk(tasks, 'Outline').id, NOW);
    tasks = recoverAfterRestart(tasks, NOW + 600 * MINUTE);
    expect(findRunning(tasks)).toBeNull();
    expect(chunk(tasks, 'Outline').loggedMs).toBe(60 * MINUTE);
  });

  test('never takes away time that was already saved', () => {
    let tasks = essayWith('Outline');
    const { id } = chunk(tasks, 'Outline');
    tasks = pause(startChunk(tasks, id, NOW), id, NOW + 25 * MINUTE);
    tasks = startChunk(tasks, id, NOW + 30 * MINUTE);
    tasks = recoverAfterRestart(tasks, NOW + 600 * MINUTE);
    expect(chunk(tasks, 'Outline').loggedMs).toBe(85 * MINUTE);
  });
});

describe('task titles', () => {
  const PLAN = { title: 'French Revolution Essay', chunks: [{ title: 'Find five sources' }] };

  test('the AI never replaces a title the user wrote', () => {
    const renamed = { ...newTask('Opening words…', NOW), details: 'Some assignment text' };
    expect(applyPlan([renamed], renamed.id, PLAN)[0]?.title).toBe('French Revolution Essay');
    expect(applyPlan(renameTask([renamed], renamed.id, 'Mine'), renamed.id, PLAN)[0]?.title).toBe('Mine');

    const typed = newTask('My essay', NOW);
    expect(applyPlan(addDetails([typed], typed.id, 'Notes'), typed.id, PLAN)[0]?.title).toBe('My essay');
  });
});

describe('suggestions', () => {
  test('only the picked ones become chunks', () => {
    const task = newTask('Essay', NOW);
    let tasks = applyPlan([task], task.id, { title: '', chunks: [{ title: 'Outline', kind: 'writing' as const }, { title: 'Intro', kind: 'reading' as const }] });
    expect(tasks[0]?.chunks).toEqual([]);
    tasks = acceptSuggestions(tasks, task.id, tasks[0]!.suggestions.slice(1), NOW);
    expect(tasks[0]?.chunks.map((c) => [c.title, c.kind])).toEqual([['Intro', 'reading']]);
    expect(tasks[0]?.suggestions).toEqual([]);
  });
});

describe('chunk more', () => {
  const titles = (tasks: Task[]) => tasks[0]!.chunks.map((c) => c.title);
  const PIECES = { title: '', chunks: [{ title: 'Open a doc' }, { title: 'List points' }, { title: 'Write a line' }] };

  /** Outline is done. Smaller chunks are waiting to replace Intro and Draft. */
  function asked() {
    let tasks = essayWith('Outline', 'Intro', 'Draft');
    tasks = finishChunk(tasks, chunk(tasks, 'Outline').id, NOW);
    return applyPlan(tasks, tasks[0]!.id, PIECES, [chunk(tasks, 'Intro').id, chunk(tasks, 'Draft').id]);
  }
  const accept = (tasks: Task[], now = NOW, picked = tasks[0]!.suggestions) =>
    acceptSuggestions(tasks, tasks[0]!.id, picked, now);

  test('replaces the unfinished chunks, and never the done ones', () => {
    const tasks = accept(asked());
    expect(titles(tasks)).toEqual(['Outline', 'Open a doc', 'List points', 'Write a line']);
    expect(chunk(tasks, 'Outline').doneAt).toBe(NOW);
    expect(tasks[0]).toMatchObject({ suggestions: [], replacing: undefined });
  });

  test('changes nothing until accepted, or when turned down', () => {
    expect(titles(asked())).toEqual(['Outline', 'Intro', 'Draft']);
    expect(titles(accept(asked(), NOW, []))).toEqual(['Outline', 'Intro', 'Draft']);
  });

  test('keeps the time spent on replaced chunks, even one still running', () => {
    let tasks = asked();
    const intro = chunk(tasks, 'Intro').id;
    tasks = startChunk(pause(startChunk(tasks, intro, NOW), intro, NOW + 5 * MINUTE), chunk(tasks, 'Draft').id, NOW + 6 * MINUTE);
    tasks = accept(tasks, NOW + 8 * MINUTE);
    expect(findCurrent(tasks)).toBeNull();
    expect(tasks[0]!.loggedMs).toBe(7 * MINUTE);
    expect(totalMs(tasks[0]!, NOW + 99 * MINUTE)).toBe(7 * MINUTE);
  });

  test('leaves chunks alone that were done or added while it was being decided', () => {
    let tasks = asked();
    tasks = finishChunk(tasks, chunk(tasks, 'Intro').id, NOW);
    tasks = addChunk(tasks, tasks[0]!.id, 'Mine', NOW);
    expect(titles(accept(tasks))).toEqual([
      'Outline', 'Intro', 'Open a doc', 'List points', 'Write a line', 'Mine',
    ]);
  });
});
