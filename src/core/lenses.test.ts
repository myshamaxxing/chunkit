import { describe, expect, test } from 'vitest';
import { dayOf, groupTasks, hasSlot, quickChunks, viewsFor, type ListView, type Lenses } from './lenses';
import { addChunk, finishChunk, finishTask, newTask, planToday, setKinds, setStars, tagChunk, tagTask } from './tasks';
import type { Task } from './types';

const TODAY = 'Mon Jan 05 2026';
const TOMORROW = 'Tue Jan 06 2026';
const tasksCalled = (...titles: string[]) => titles.map((t) => ({ ...newTask(t, 0), id: t }));
const shown = (tasks: Task[], view: ListView, lenses: Lenses = {}, day = TODAY) =>
  Object.fromEntries(groupTasks(tasks, view, lenses, day).map((g) => [g.heading, g.tasks.map((t) => t.title)]));

test('there is only the plain list until a lens with a view is on', () => {
  expect(viewsFor({})).toEqual([]);
  expect(viewsFor({ stars: true })).toEqual([]);
  expect(viewsFor({ today: true }).map((v) => v.name)).toEqual(['List', 'Today']);
  expect(shown(tasksCalled('A', 'B'), 'list')).toEqual({ '': ['A', 'B'] });
});

test('the matrix groups tasks by priority, and unsorted ones come last', () => {
  let tasks = tasksCalled('A', 'B', 'C');
  tasks = tagTask(tagTask(tasks, 'B', { priority: 'both' }), 'C', { priority: 'neither' });
  expect(shown(tasks, 'matrix')).toEqual({ 'Do first': ['B'], 'Can wait': ['C'], 'Not sorted yet': ['A'] });
});

describe('today', () => {
  test('holds one big task, and a finished one keeps its slot', () => {
    let tasks = planToday(tasksCalled('A', 'B'), 'A', 'big', TODAY);
    expect(planToday(tasks, 'B', 'big', TODAY)).toBe(tasks);
    tasks = finishTask(tasks, 'A', 1);
    expect(hasSlot(tasks, 'big', TODAY)).toBe(false);
    expect(shown(tasks, 'today')).toMatchObject({ 'Big: 1 of 1 picked, 1 done': [], 'Not today': ['B'] });
  });

  test('has 3 medium and 5 small slots, and taking a task off frees one', () => {
    const names = ['A', 'B', 'C', 'D', 'E', 'F'];
    for (const [size, slots] of [['medium', 3], ['small', 5]] as const) {
      let tasks = names.reduce((all, n) => planToday(all, n, size, TODAY), tasksCalled(...names));
      expect(tasks.filter((t) => t.today)).toHaveLength(slots);
      tasks = planToday(tasks, 'A', null, TODAY);
      expect(hasSlot(tasks, size, TODAY)).toBe(true);
    }
  });

  test('is empty again the next day', () => {
    const tasks = planToday(tasksCalled('A'), 'A', 'big', TODAY);
    expect(shown(tasks, 'today', {}, TOMORROW)).toMatchObject({ 'Big: 0 of 1 picked': [], 'Not today': ['A'] });
  });

  test('goes by the local calendar day', () => {
    expect(dayOf(new Date(2026, 0, 5, 23, 59).getTime())).toBe(TODAY);
    expect(dayOf(new Date(2026, 0, 6, 0, 1).getTime())).toBe(TOMORROW);
  });
});

test('starred tasks come first only while 80/20 is on, and starring again replaces the old stars', () => {
  let tasks = setStars(tasksCalled('A', 'B', 'C'), ['A', 'B', 'C'], ['B']);
  expect(shown(tasks, 'list')['']).toEqual(['A', 'B', 'C']);
  expect(shown(tasks, 'list', { stars: true })['']).toEqual(['B', 'A', 'C']);
  tasks = setStars(tasks, ['A', 'B'], ['A']);
  expect(shown(tasks, 'list', { stars: true })['']).toEqual(['A', 'B', 'C']);
});

test('starring chunks leaves the ones that were not asked about alone', () => {
  let tasks = ['x', 'y'].reduce((all, t) => addChunk(all, 'A', t, 0), tasksCalled('A'));
  const [x, y] = tasks[0]!.chunks.map((c) => c.id);
  tasks = setStars(setStars(tasks, [x!], [x!]), [y!], [y!]);
  expect(tasks[0]!.chunks.map((c) => c.starred)).toEqual([true, true]);
});

test('batches put similar tasks together, and the AI never changes a kind the user chose', () => {
  let tasks = tagTask(tasksCalled('A', 'B', 'C', 'D'), 'A', { kind: 'admin' });
  tasks = setKinds(tasks, { A: 'home', B: 'messages', C: 'admin' });
  expect(shown(tasks, 'batches')).toEqual({ 'Emails and calls': ['B'], Admin: ['A', 'C'], 'No kind yet': ['D'] });
});

test('blocks place tasks in a part of the day, only for that day', () => {
  const tasks = tagTask(tasksCalled('A', 'B'), 'A', { block: { day: TODAY, part: 'evening' } });
  expect(shown(tasks, 'blocks')).toEqual({ Morning: [], Afternoon: [], Evening: ['A'], 'Any time': ['B'] });
  expect(shown(tasks, 'blocks', {}, TOMORROW)).toMatchObject({ Evening: [], 'Any time': ['A', 'B'] });
});

test('quick wins hold tiny tasks, and tiny chunks that are not done yet', () => {
  let tasks = tagTask(tasksCalled('A', 'B'), 'B', { quick: true });
  expect(shown(tasks, 'quick')).toEqual({ 'Quick wins': ['B'], 'Everything else': ['A'] });

  for (const title of ['x', 'y', 'z']) tasks = addChunk(tasks, 'A', title, 0);
  const [x, y] = tasks[0]!.chunks.map((c) => c.id);
  tasks = tagChunk(tagChunk(tasks, x!, { quick: true }), y!, { quick: true });
  tasks = finishChunk(tasks, x!, 1);
  expect(quickChunks(tasks).map((q) => q.chunk.title)).toEqual(['y']);
  expect(quickChunks(finishTask(tasks, 'A', 2))).toEqual([]);
});
