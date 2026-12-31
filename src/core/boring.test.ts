import { describe, expect, test } from 'vitest';
import { lastTimeMs, orderRemedies } from './boring';
import { addChunk, endQuest, newTask, setBoring, setQuest, tagItem } from './tasks';
import type { Chunk, Task } from './types';

const essay = () => addChunk([{ ...newTask('Essay', 0), id: 't' }], 't', 'Fix the citations', 0);
const chunkOf = (tasks: Task[]) => tasks[0]!.chunks[0]!;

test('the remedy picked most is offered first, and the rest keep their order', () => {
  expect(orderRemedies({}).map((r) => r.id)).toEqual(['quest', 'speedrun', 'pair', 'shrink']);
  expect(orderRemedies({ shrink: 3, pair: 1 }).map((r) => r.id)).toEqual(['shrink', 'pair', 'quest', 'speedrun']);
});

describe('quest mode', () => {
  test('keeps the plain title, even when asked twice, on a chunk or a task', () => {
    const start = essay();
    for (const get of [chunkOf, (tasks: Task[]) => tasks[0]!]) {
      const { id, title } = get(start);
      let tasks = setQuest(setQuest(start, id, 'Slay it'), id, 'Hunt it down');
      expect(get(tasks).title).toBe('Hunt it down');
      tasks = endQuest(tasks, id);
      expect(get(tasks)).toMatchObject({ title, plainTitle: undefined });
    }
  });

  test('ends with the flag, and so do the other remedies', () => {
    const start = essay();
    const { id } = chunkOf(start);
    let tasks = tagItem(setBoring(start, id, true), id, { toBeatMs: 5, pairedWith: 'Music' });
    tasks = setBoring(setQuest(tasks, id, 'Slay it'), id, false);
    expect(JSON.stringify(tasks)).toBe(JSON.stringify(start));
  });
});

describe('the time to race in a speedrun', () => {
  const chunk = (change: Partial<Chunk>): Chunk => ({
    id: 'c', title: 'c', kind: 'writing', loggedMs: 100, runningSince: null, doneAt: 1, ...change,
  });
  const having = (...chunks: Chunk[]): Task[] => [{ ...newTask('Essay', 0), chunks }];

  test('is the latest one on the same kind of work', () => {
    const tasks = having(
      chunk({ loggedMs: 300, doneAt: 9 }), chunk({ loggedMs: 200, doneAt: 5 }),
      chunk({ kind: 'admin', loggedMs: 50, doneAt: 20 }),
    );
    expect(lastTimeMs(tasks, 'writing', 'chunk')).toBe(300);
    expect(lastTimeMs(tasks, 'home', 'chunk')).toBeNull();
  });

  test('ignores what was not timed, not done or forgotten', () => {
    const tasks = having(chunk({ loggedMs: 0 }), chunk({ doneAt: null }), chunk({ forgotten: true }));
    expect(lastTimeMs(tasks, 'writing', 'chunk')).toBeNull();
  });

  test('compares whole tasks only with whole tasks, and chunks without a kind use their task’s', () => {
    const laundry: Task = { ...newTask('Laundry', 0), kind: 'home', loggedMs: 700, finishedAt: 3 };
    const clean: Task = { ...newTask('Clean', 0), kind: 'home', finishedAt: 8, chunks: [chunk({ kind: undefined, loggedMs: 40 })] };
    expect(lastTimeMs([laundry, clean], 'home', 'task')).toBe(700);
    expect(lastTimeMs([laundry, clean], 'home', 'chunk')).toBe(40);
  });
});
