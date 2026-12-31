import { expect, vi } from 'vitest';
import { test } from './fixture';

const chunk = (title: string, loggedMs: number) => ({
  id: title, title, timeLimitMin: 1, loggedMs, runningSince: null, doneAt: null,
});
const task = {
  id: 't', title: 'Essay', createdAt: 1, suggestions: [], chunks: [],
  loggedMs: 0, runningSince: null, finishedAt: null,
};
const essay = (loggedMs = 0) => [
  { ...task, chunks: [chunk('Outline', loggedMs)] },
];

test('a paused chunk stays on screen in the panel and popup until it is done', async ({ app }) => {
  const { panel } = app;
  await app.saveTasks(essay());
  await panel.openTask();
  await panel.click('Start');
  await panel.sees('Now · Essay');
  await panel.sees('0:02');

  const popup = await app.openPopup();
  await popup.sees('Now · Essay');
  await popup.click('Pause');
  await popup.sees('Paused · Essay');

  await panel.page.bringToFront();
  await panel.click('Log');
  await panel.sees('Nothing finished yet');
  await panel.sees('Paused · Essay');
  await panel.click('Resume');
  await panel.sees('Now · Essay');
  await panel.click('Done');
  await panel.doesNotSee('Now · Essay');
  await panel.sees('You beat it!');
  await panel.sees('1 chunk done today.');
  await panel.sees('100% · 1 of 1 chunks');
  await popup.page.bringToFront();
  await popup.sees('You beat it!');
});

test('a notification appears when the time is up', async ({ app }) => {
  await app.saveTasks(essay(57_000)); // 3 seconds left of 1 minute
  await app.panel.openTask();
  await app.panel.click('Resume');
  await vi.waitFor(async () => expect(await app.notifications()).toBe(1), { timeout: 20_000, interval: 500 });
});

test('a task without chunks can be timed from start to finish, and shows in the log', async ({ app }) => {
  const { panel } = app;
  await panel.fill('Task', 'Laundry');
  await panel.click('Add');
  await panel.click('Start');
  await panel.sees('Now · Laundry');
  await panel.sees('0:02');
  await panel.doesNotSee('Time limit:');
  await panel.click('Pause');
  await panel.sees('Paused · Laundry');
  await panel.click('Resume');
  await panel.sees('Now · Laundry');
  await panel.click('Done');
  await panel.sees('Done! 1 min.');
  await panel.sees('No tasks yet');
  await panel.click('Log');
  await panel.sees('100%');
  await panel.sees('Finished');
  await panel.doesNotSee('Undo finish'); // going elsewhere ends the chance to undo
});

test('"Still working on this?" pauses the stopwatch when nobody answers', async ({ app }) => {
  // Limit of 1 minute, asked at 2, and 6 seconds short of the pause at 12.
  const running = {
    ...chunk('Outline', 0), runningSince: Date.now() - 12 * 60_000 + 6000, checkAtMs: 2 * 60_000,
  };
  await app.saveTasks([{ ...task, chunks: [running] }]);
  await app.panel.sees('Still working on this?');
  await vi.waitFor(() => app.panel.sees('Paused · Essay'), { timeout: 25_000 });
  await app.panel.sees('12:00');
  await app.panel.doesNotSee('Still working on this?');
});

test('answering "Still working" keeps the stopwatch going, and the notification goes away', async ({ app }) => {
  const running = {
    ...chunk('Outline', 0), runningSince: Date.now() - 2 * 60_000 + 3000, checkAtMs: 2 * 60_000,
  };
  await app.saveTasks([{ ...task, chunks: [running] }]);
  await app.panel.sees('Still working on this?');
  await vi.waitFor(async () => expect(await app.notifications()).toBe(1), { timeout: 20_000, interval: 500 });
  await app.panel.click('Still working');
  await app.panel.doesNotSee('Still working on this?');
  await app.panel.sees('Now · Essay');
  await vi.waitFor(async () => expect(await app.notifications()).toBe(0), { timeout: 5000 });
});

test('tasks and chunks can be worked on from the list and the log', async ({ app }) => {
  const { panel } = app;
  await app.saveTasks([{ ...task, id: 'l', title: 'Laundry' }, { ...task, chunks: [chunk('Outline', 0), chunk('Intro', 0)] }]);
  await panel.click('Start'); // the first row has no chunks
  await panel.sees('Now · Laundry');
  await panel.click('Done');
  await panel.sees('You finished “Laundry”.');

  await panel.page.click('summary');
  await panel.click('Start');
  await panel.sees('Now · Essay');
  await panel.click('Done');
  await panel.sees('50% · 1 of 2 chunks');

  await panel.click('Log');
  await panel.sees('Laundry');
  await panel.doesNotSee('Essay');
  await panel.page.select('select', 'unfinished');
  await panel.sees('Essay');
  await panel.doesNotSee('Laundry');
  await panel.sees('In progress');
  await panel.page.click('summary');
  await panel.click('Start');
  await panel.sees('Now · Essay');
  await panel.page.select('select', 'all');
  await panel.sees('Laundry');
  await panel.openTask();
  await panel.sees('Make my chunks');
  await panel.sees('Intro');
});
