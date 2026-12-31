import { describe, expect, test } from 'vitest';
import {
  addFound, asOneTask, isTitle, newImport, removeImport, renameFound, setFound, splitLines,
} from './imports';
import { applyPlan, newTask } from './tasks';

const LONG = 'Write a 1500-word essay comparing two causes of the French Revolution, with five sources and a bibliography.';
const PLAN = { title: 'French Revolution Essay', chunks: [{ title: 'Find five sources' }] };

test('only one short line counts as a title', () => {
  expect(isTitle('  Buy milk ')).toBe(true);
  expect(isTitle('Buy milk\nCall Sam')).toBe(false);
  expect(isTitle(LONG)).toBe(false);
});

test('one short line needs no looking through, and longer text does', () => {
  expect(newImport(' Buy milk ').found).toMatchObject([{ title: 'Buy milk' }]);
  expect(newImport('Buy milk\nCall Sam').found).toBeNull();
});

describe('without AI', () => {
  test('each line is a task, without bullets, numbers, checkboxes or blank lines', () => {
    const text = '# Today\n- Buy milk\n\n* [ ] Call Sam\n[x] Pay rent\n2. Email Jo\n---\n3 eggs\r\n';
    expect(splitLines(text).map((f) => f.title)).toEqual([
      'Today', 'Buy milk', 'Call Sam', 'Pay rent', 'Email Jo', '3 eggs',
    ]);
  });

  test('a long line gets a short title and keeps its full text as details', () => {
    expect(splitLines(LONG)).toMatchObject([
      { title: 'Write a 1500-word essay comparing two causes of the French…', details: LONG },
    ]);
  });
});

describe('the whole text as one task', () => {
  test('is titled by its heading and keeps all of the text', () => {
    const text = '# Checkout redesign PRD\n\nGoal: fewer steps.\n- Guest checkout';
    expect(asOneTask(text)).toMatchObject({ title: 'Checkout redesign PRD', details: text });
  });

  test('can be named by the AI later, unless the user has renamed it', () => {
    const waiting = setFound([newImport(LONG)], 'x', null);
    const imports = setFound(waiting, waiting[0]!.id, [asOneTask(LONG)]);
    const titleAfterPlan = (from: typeof imports) => {
      const tasks = addFound([], from[0]!.found!, 1);
      return applyPlan(tasks, tasks[0]!.id, PLAN)[0]!.title;
    };
    expect(titleAfterPlan(imports)).toBe('French Revolution Essay');
    expect(titleAfterPlan(renameFound(imports, imports[0]!.found![0]!.id, 'Mine'))).toBe('Mine');
  });
});

test('picked tasks go on top in the order they were found, and leave what was there alone', () => {
  const old = newTask('Old', 0);
  const tasks = addFound([old], splitLines('A\nB'), 5);
  expect(tasks.map((t) => t.title)).toEqual(['A', 'B', 'Old']);
  expect(tasks[0]).toMatchObject({ createdAt: 5, chunks: [], finishedAt: null });
  expect(tasks[2]).toBe(old);
});

test('a kind the AI found goes with the task', () => {
  expect(addFound([], [{ id: 'f', title: 'Email Jo', kind: 'messages' }], 0)[0]!.kind).toBe('messages');
});

test('text dismissed while it is being looked through does not come back', () => {
  const imported = newImport('A\nB');
  const imports = removeImport([imported], imported.id);
  expect(setFound(imports, imported.id, splitLines('A\nB'))).toEqual([]);
});
