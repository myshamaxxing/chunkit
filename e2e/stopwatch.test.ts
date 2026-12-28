import { expect, vi } from 'vitest';
import { test } from './fixture';

const chunk = (title: string, loggedMs: number) => ({
  id: title, title, estimateMin: 1, loggedMs, runningSince: null, doneAt: null,
});
const essay = (loggedMs = 0) => [
  { id: 't', title: 'Essay', createdAt: 1, suggestions: [], chunks: [chunk('Outline', loggedMs)] },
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
  await panel.sees('Paused · Essay');
  await panel.click('Resume');
  await panel.sees('Now · Essay');
  await panel.click('Done');
  await panel.doesNotSee('Time to beat');
  await panel.sees('your estimate'); // now in the log
});

test('a notification appears when the time is up', async ({ app }) => {
  await app.saveTasks(essay(57_000)); // 3 seconds left of 1 minute
  await app.panel.openTask();
  await app.panel.click('Resume');
  await vi.waitFor(async () => expect(await app.notifications()).toBe(1), { timeout: 20_000, interval: 500 });
});
