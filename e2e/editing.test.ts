import { expect } from 'vitest';
import { test } from './fixture';

test('titles and chunks can be edited, and everything is still there after reopening', async ({ app }) => {
  const { panel } = app;
  await panel.fill('Task', 'Esay');
  await panel.click('Add');
  await panel.openTask();
  await panel.sees('Add details');
  await panel.fill('New chunk', 'Outlin');
  await panel.click('Add');
  await panel.sees('Outlin');

  await panel.doubleClickAndType('Esay', 'Essay');
  await panel.page.keyboard.press('Enter');
  await panel.sees('Essay');
  await panel.doubleClickAndType('Outlin', 'Outline');
  await panel.page.keyboard.press('Enter');
  await panel.sees('Outline');

  await panel.doubleClickAndType('Essay', 'Changed my mind');
  await panel.page.keyboard.press('Escape');
  await panel.sees('Essay');

  await panel.page.reload();
  await panel.openTask();
  await panel.sees('Essay');
  await panel.sees('Outline');

  await panel.click('Delete task');
  await panel.sees('No tasks yet');
});

test('a done chunk can be undone', async ({ app }) => {
  const { panel } = app;
  await panel.fill('Task', 'Essay');
  await panel.click('Add');
  await panel.openTask();
  for (const [i, title] of ['Outline', 'Intro'].entries()) {
    await panel.fill('New chunk', title);
    await panel.click('Add');
    await panel.page.waitForFunction((n) => document.querySelectorAll('li').length === n, {}, i + 1);
  }
  await panel.click('Start');
  await panel.click('Pause');
  await panel.sees('Paused · Essay');
  await panel.click('Done');
  await panel.sees('Undo');
  await panel.click('Undo');
  await panel.doesNotSee('Undo');
});

test('tasks saved with time limits open without them, keep their times, and are backed up', async ({ app }) => {
  const { panel } = app;
  const old = [{
    id: 't', title: 'Essay', createdAt: 1, suggestions: [], loggedMs: 0, runningSince: null, finishedAt: null,
    chunks: [{ id: 'c', title: 'Outline', timeLimitMin: 25, loggedMs: 65_000, runningSince: null, doneAt: null }],
  }];
  await app.saveTasks(old);
  await app.forgetVersion();
  await panel.page.reload();
  await panel.openTask();
  await panel.sees('Outline');
  await panel.sees('1:05 spent');
  await panel.doesNotSee('25');
  expect(await app.saved('tasksBeforeV3')).toEqual(old);
  expect(JSON.stringify(await app.saved('tasks'))).not.toContain('timeLimitMin');
});

test('a task can be marked done early after a warning, and that can be undone', async ({ app }) => {
  const { panel } = app;
  await panel.fill('Task', 'Essay');
  await panel.click('Add');
  await panel.openTask();
  for (const [i, title] of ['Outline', 'Intro'].entries()) {
    await panel.fill('New chunk', title);
    await panel.click('Add');
    await panel.page.waitForFunction((n) => document.querySelectorAll('li').length === n, {}, i + 1);
  }
  await panel.click('Mark task done');
  await panel.sees('2 chunks aren’t done. Finish anyway?');
  await panel.click('Cancel');
  await panel.doesNotSee('Finish anyway?');

  await panel.click('Mark task done');
  await panel.click('Finish anyway');
  await panel.sees('You finished “Essay”.');
  await panel.sees('No tasks yet');
  await panel.click('Undo finish');
  await panel.sees('Outline');
  await panel.doesNotSee('You finished');
});
