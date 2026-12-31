import { expect } from 'vitest';
import { fakeClaude } from './app';
import { test } from './fixture';

const chunk = (title: string, change = {}) => ({
  id: title, title, loggedMs: 0, runningSince: null, doneAt: null, ...change,
});
const task = (title: string, change = {}) => ({
  id: title, title, createdAt: 1, suggestions: [], chunks: [], loggedMs: 0, runningSince: null, finishedAt: null, ...change,
});

test('quest mode rewrites a boring task, and plain wording brings the title back', async ({ app }) => {
  const { panel } = app;
  await app.saveApiKey();
  await app.saveTasks([task('File taxes')]);
  const sent = await fakeClaude(panel.page, { mission: 'Defeat the Paper Dragon' });
  await panel.page.locator('button[aria-label="Boring"]').click();
  await panel.click('⚔️ Quest mode');
  await panel.sees('Defeat the Paper Dragon');
  expect(sent[0]).toContain('File taxes');
  await panel.click('Plain wording');
  await panel.sees('File taxes');
  await panel.doesNotSee('Dragon');
});

test('a speedrun races the last time on that kind of work', async ({ app }) => {
  const { panel } = app;
  await app.saveTasks([
    task('Essay', { chunks: [chunk('Intro', { loggedMs: 12 * 60_000, doneAt: 5, kind: 'writing' }), chunk('Ending')] }),
  ]);
  await panel.openTask();
  await panel.page.locator('li button[aria-label="Boring"]').click();
  await panel.click('🏁 Speedrun');
  await panel.sees('What kind of work is this?');
  await panel.choose('Kind of work', 'home');
  await panel.sees('No time to race yet for “Home”');
  await panel.choose('Kind of work', 'writing');
  await panel.sees('🏁 Last time: 12:00');
  await panel.click('Start');
  await panel.sees('0:01');
  await panel.click('Done');
  await panel.sees('Faster than last time!');
});

test('pairing works without an API key, and the favourite remedy is offered first', async ({ app }) => {
  const { panel } = app;
  await app.saveTasks([task('Dishes'), task('Laundry')]);
  const flags = 'button[aria-label="Boring"]';
  await panel.page.locator(flags).click();
  await panel.sees('need your API key');
  await panel.click('🎧 Pair it');
  await panel.click('Music');
  await panel.sees('🎧 With: Music');
  await panel.click('Start');
  await panel.sees('Now · Dishes');

  await (await panel.page.$$(flags))[1]!.click();
  await panel.sees('Want to make it less boring?');
  const first = await panel.page.$eval('[role=group][aria-label="Make it less boring"] button', (b) => b.textContent);
  expect(first).toBe('🎧 Pair it');
});

test('shrinking a chunk replaces only that one, after a review', async ({ app }) => {
  const { panel } = app;
  await app.saveApiKey();
  await app.saveTasks([task('Essay', { chunks: [chunk('Write intro'), chunk('Write ending')] })]);
  const sent = await fakeClaude(panel.page, { title: '', chunks: [{ title: 'Open a doc' }, { title: 'Type one bad line' }] });
  await panel.openTask();
  await panel.page.locator('li button[aria-label="Boring"]').click();
  await panel.click('🤏 Shrink it');
  await panel.sees('will replace “Write intro”');
  expect(sent[0]).toContain('leave alone:\n- Write ending');
  await panel.click('Replace with 2');
  await panel.doesNotSee('Write intro');
  await panel.sees('Type one bad line');
  await panel.sees('Write ending');
});
