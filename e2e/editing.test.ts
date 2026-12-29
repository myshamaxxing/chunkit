import { expect } from 'vitest';
import { test } from './fixture';

test('titles, chunks and times can be edited, and everything is still there after reopening', async ({ app }) => {
  const { panel } = app;
  await panel.fill('Chunk length', '45');
  await panel.fill('Big task', 'Esay');
  await panel.click('Add');
  await panel.sees('Got more info?');
  await panel.fill('New chunk', 'Outlin');
  await panel.click('Add');
  await panel.sees('Time limit: 45 min'); // uses the chosen length

  await panel.doubleClickAndType('Esay', 'Essay');
  await panel.page.keyboard.press('Enter');
  await panel.sees('Essay');
  await panel.doubleClickAndType('Outlin', 'Outline');
  await panel.page.keyboard.press('Enter');
  await panel.sees('Outline');
  await panel.doubleClickAndType('45', '20');
  await panel.page.keyboard.press('Enter');
  await panel.sees('Time limit: 20 min');

  await panel.doubleClickAndType('Essay', 'Changed my mind');
  await panel.page.keyboard.press('Escape');
  await panel.sees('Essay');

  await panel.page.reload();
  await panel.openTask();
  await panel.sees('Essay');
  await panel.sees('Outline');
  await panel.sees('Time limit: 20 min');

  await panel.click('Delete task');
  await panel.sees('No tasks yet');
});

test('a paused chunk’s time limit can be changed, and a done one’s cannot until it is undone', async ({ app }) => {
  const { panel } = app;
  await panel.fill('Big task', 'Essay');
  await panel.click('Add');
  await panel.fill('New chunk', 'Outline');
  await panel.click('Add');
  await panel.sees('Which chunk finishes');
  await panel.fill('New chunk', 'Intro');
  await panel.click('Add');
  await panel.page.waitForFunction(() => document.querySelectorAll('li').length === 2);
  await panel.click('Start');
  await panel.click('Pause');
  await panel.sees('Paused · Essay');
  await panel.doubleClickAndType('30', '20');
  await panel.page.keyboard.press('Enter');
  await panel.sees('Time limit: 20 min');

  const editable = () => panel.page.$$eval('[aria-label^="Time limit: "]', (found) => found.length);
  await panel.click('Done');
  await panel.sees('Undo');
  await panel.sees('Time limit: 20 min');
  expect(await editable()).toBe(1);
  await panel.click('Undo');
  await panel.doesNotSee('Undo');
  expect(await editable()).toBe(2);
});

test('tasks saved before time limits were renamed still open with their times', async ({ app }) => {
  const { panel } = app;
  await app.saveTasks([{
    id: 't', title: 'Essay', createdAt: 1, suggestions: [],
    chunks: [{ id: 'c', title: 'Outline', estimateMin: 25, loggedMs: 65_000, runningSince: null, doneAt: null }],
  }]);
  await panel.page.reload();
  await panel.openTask();
  await panel.sees('Outline');
  await panel.sees('Time limit: 25 min');
  await panel.sees('1:05 spent');
});

test('the final chunk finishes the big task early after a warning, and that can be undone', async ({ app }) => {
  const { panel } = app;
  await panel.fill('Big task', 'Essay');
  await panel.click('Add');
  for (const [i, title] of ['Submit', 'Outline', 'Intro'].entries()) {
    await panel.fill('New chunk', title);
    await panel.click('Add');
    await panel.page.waitForFunction((n) => document.querySelectorAll('li').length === n, {}, i + 1);
  }
  await panel.click('Make final'); // the first one, Submit
  await panel.sees('Final chunk · Time limit: 30 min');
  await panel.doesNotSee('Which chunk finishes');

  const finalDone = async () =>
    (await panel.page.waitForSelector('::-p-xpath(//li[contains(., "Final chunk")]//button[.="Done"])'))!.click();
  await finalDone();
  await panel.sees('2 chunks aren’t done. Finish anyway?');
  await panel.click('Cancel');
  await panel.doesNotSee('Finish anyway?');
  await panel.sees('Outline');

  await finalDone();
  await panel.click('Finish anyway');
  await panel.sees('You finished “Essay”.');
  await panel.sees('No tasks yet');
  await panel.click('Undo finish');
  await panel.sees('Outline');
  await panel.sees('Final chunk · Time limit: 30 min');
  await panel.doesNotSee('You finished');
});
