import { describe, expect, test } from 'vitest';
import {
  acceptSuggestions, addChunk, addDetails, applyPlan, cleanTimeLimit, editChunk, findCurrent,
  findRunning, finishChunk, newTask, newTaskFromInput, newTaskFromText, pause, recoverAfterRestart, renameTask,
  reopenChunk, startChunk,
} from './tasks';
import { elapsedMs } from './stopwatch';
import type { Chunk, Task } from './types';

const NOW = 1_000_000;
const MINUTE = 60_000;

/** One task called "Essay" with a chunk for each title, 10 minutes each. */
function essayWith(...titles: string[]): Task[] {
  const task = newTask('Essay', NOW);
  return titles.reduce((tasks, title) => addChunk(tasks, task.id, title, 10, NOW), [task]);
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
  test('pauses the chunk and counts no more than its time limit', () => {
    let tasks = essayWith('Outline');
    tasks = startChunk(tasks, chunk(tasks, 'Outline').id, NOW);
    tasks = recoverAfterRestart(tasks, NOW + 600 * MINUTE);
    expect(findRunning(tasks)).toBeNull();
    expect(chunk(tasks, 'Outline').loggedMs).toBe(10 * MINUTE);
  });

  test('never takes away time that was already saved', () => {
    let tasks = essayWith('Outline');
    const { id } = chunk(tasks, 'Outline');
    tasks = pause(startChunk(tasks, id, NOW), id, NOW + 25 * MINUTE);
    tasks = startChunk(tasks, id, NOW + 30 * MINUTE);
    tasks = recoverAfterRestart(tasks, NOW + 600 * MINUTE);
    expect(chunk(tasks, 'Outline').loggedMs).toBe(25 * MINUTE);
  });
});

describe('task titles', () => {
  const PLAN = { title: 'French Revolution Essay', chunks: [{ title: 'Find five sources' }] };

  test('selected text uses its opening words until the AI names it', () => {
    const task = newTaskFromText(
      'Write a 1500-word essay comparing two causes of the French Revolution.', NOW,
    );
    expect(task.title).toBe('Write a 1500-word essay comparing two causes of the French…');
    expect(applyPlan([task], task.id, PLAN, 30)[0]?.title).toBe('French Revolution Essay');
  });

  test('a short line is just a title, with no details', () => {
    const task = newTaskFromInput('  Write my essay ', NOW);
    expect(task.title).toBe('Write my essay');
    expect(task.details).toBeUndefined();
  });

  test('a pasted description becomes the details, and its heading or opening words the title', () => {
    const headed = '# Checkout redesign PRD\n\nGoal: fewer steps.\n- Guest checkout';
    expect(newTaskFromInput(headed, NOW)).toMatchObject({ title: 'Checkout redesign PRD', details: headed });

    const long = 'Write a 1500-word essay comparing two causes of the French Revolution, with five sources and a bibliography.';
    const task = newTaskFromInput(long, NOW);
    expect(task).toMatchObject({ title: 'Write a 1500-word essay comparing two causes of the French…', details: long });
    expect(applyPlan([task], task.id, PLAN, 30)[0]?.title).toBe('French Revolution Essay');
  });

  test('the AI never replaces a title the user wrote', () => {
    const renamed = newTaskFromText('Some assignment text', NOW);
    expect(applyPlan(renameTask([renamed], renamed.id, 'Mine'), renamed.id, PLAN, 30)[0]?.title).toBe('Mine');

    const typed = newTask('My essay', NOW);
    expect(applyPlan(addDetails([typed], typed.id, 'Notes'), typed.id, PLAN, 30)[0]?.title).toBe('My essay');
  });
});

describe('suggestions', () => {
  test('all get the chosen chunk length, and only the picked ones become chunks', () => {
    const task = newTask('Essay', NOW);
    let tasks = applyPlan([task], task.id, { title: '', chunks: [{ title: 'Outline' }, { title: 'Intro' }] }, 45);
    expect(tasks[0]?.suggestions.map((s) => s.timeLimitMin)).toEqual([45, 45]);

    tasks = acceptSuggestions(tasks, task.id, tasks[0]!.suggestions.slice(1), NOW);
    expect(tasks[0]?.chunks.map((c) => [c.title, c.timeLimitMin])).toEqual([['Intro', 45]]);
    expect(tasks[0]?.suggestions).toEqual([]);
  });
});

describe('time limits', () => {
  test('can be changed while a chunk is running or paused', () => {
    let tasks = essayWith('Outline');
    const { id } = chunk(tasks, 'Outline');
    tasks = editChunk(startChunk(tasks, id, NOW), id, { timeLimitMin: 20 }, NOW);
    expect(chunk(tasks, 'Outline').timeLimitMin).toBe(20);
    tasks = editChunk(pause(tasks, id, NOW + 5000), id, { timeLimitMin: 25 }, NOW);
    expect(chunk(tasks, 'Outline')).toMatchObject({ timeLimitMin: 25, loggedMs: 5000, paused: true });
  });

  test('are fixed once the chunk is done, until that is undone', () => {
    let tasks = essayWith('Outline', 'Intro');
    const { id } = chunk(tasks, 'Outline');
    tasks = editChunk(finishChunk(tasks, id, NOW), id, { title: 'Plan', timeLimitMin: 20 }, NOW);
    expect(chunk(tasks, 'Plan').timeLimitMin).toBe(10);
    tasks = editChunk(reopenChunk(tasks, id), id, { timeLimitMin: 20 }, NOW);
    expect(chunk(tasks, 'Plan').timeLimitMin).toBe(20);
  });
});

test.each([[0, 1], [-5, 1], [12.4, 12], [9999, 480]])('%d minutes is saved as %d', (typed, saved) => {
  expect(cleanTimeLimit(typed)).toBe(saved);
});
