import { expect } from 'vitest';
import { fakeClaude, type openApp } from './app';
import { test } from './fixture';

type App = Awaited<ReturnType<typeof openApp>>;

const task = (title: string) => ({
  id: title, title, createdAt: 1, suggestions: [], chunks: [], loggedMs: 0, runningSince: null, finishedAt: null,
});

async function switchOn({ panel }: App, ...lenses: string[]) {
  await panel.click('Settings');
  for (const lens of lenses) {
    await panel.tick(lens);
    await panel.page.waitForSelector(`input[aria-label="${lens}"]:checked`);
  }
  await panel.click('Tasks');
}

test('lenses are off at first, and a chosen view is remembered until its lens is switched off', async ({ app }) => {
  const { panel } = app;
  await app.saveTasks([task('Essay'), task('Laundry')]);
  await panel.sees('Laundry');
  expect(await panel.page.$('[aria-label="View"]')).toBeNull();

  await switchOn(app, 'Priority matrix');
  await panel.click('Matrix');
  await panel.sees('Not sorted yet');
  await panel.choose('Priority', 'both');
  await panel.sees('Do first');

  await panel.page.reload();
  await panel.sees('Do first');
  await panel.click('Settings');
  await panel.tick('Priority matrix');
  await panel.click('Tasks');
  await panel.sees('Essay');
  await panel.doesNotSee('Do first');
});

test('1-3-5: a full size cannot be picked again', async ({ app }) => {
  const { panel } = app;
  await app.saveTasks([task('Essay'), task('Laundry')]);
  await switchOn(app, '1-3-5');
  await panel.click('Today');
  await panel.choose('Today', 'big');
  await panel.sees('Big: 1 of 1 picked');
  const full = await panel.page.$$eval('option[value=big]', (all) => all.map((o) => (o as HTMLOptionElement).disabled));
  expect(full).toEqual([false, true]);
});

test('80/20: the AI stars tasks, which move to the top, and a star can be taken off', async ({ app }) => {
  const { panel } = app;
  await app.saveApiKey();
  await app.saveTasks([task('Laundry'), task('Dishes'), task('Essay')]);
  const sent = await fakeClaude(panel.page, { picks: [3] });
  await switchOn(app, '80/20');
  await panel.click('⭐ Star the tasks that matter most');
  await panel.page.waitForFunction(() => document.querySelector('li')?.innerText.startsWith('Essay'));
  expect(sent[0]).toContain('3. Essay');
  await panel.page.click('li button[aria-label="Matters most"]');
  await panel.page.waitForFunction(() => document.querySelector('li')?.innerText.startsWith('Laundry'));
});

test('time batching: the AI sorts tasks that have no kind yet', async ({ app }) => {
  const { panel } = app;
  await app.saveApiKey();
  await app.saveTasks([{ ...task('Pay rent'), kind: 'admin' }, task('Email Jo')]);
  const sent = await fakeClaude(panel.page, { tasks: [{ number: 1, kind: 'messages' }] });
  await switchOn(app, 'Time batching');
  await panel.click('Batches');
  await panel.sees('No kind yet');
  await panel.click('Sort these by kind');
  await panel.doesNotSee('No kind yet');
  await panel.doesNotSee('Sort these by kind');
  expect(sent).toEqual(['1. Email Jo']);
});

test('time blocking: a task can be put in a part of the day', async ({ app }) => {
  const { panel } = app;
  await app.saveTasks([task('Essay')]);
  await switchOn(app, 'Time blocking');
  await panel.click('Blocks');
  await panel.choose('Part of the day', 'afternoon');
  await panel.page.waitForFunction(() => /Afternoon\s+Essay/.test(document.body.innerText));
  await panel.page.waitForFunction(() => !/Any time\s+Essay/.test(document.body.innerText));
});

test('2-minute rule: a chunk marked as quick can be done from the quick wins', async ({ app }) => {
  const { panel } = app;
  const chunk = (title: string) => ({ id: title, title, loggedMs: 0, runningSince: null, doneAt: null });
  await app.saveTasks([{ ...task('Essay'), chunks: [chunk('Open a doc'), chunk('Draft')] }]);
  await switchOn(app, '2-minute rule');
  await panel.click('Quick wins');
  await panel.sees('Mark a task or chunk with ⚡');
  await panel.openTask();
  await panel.page.locator('li button[aria-label="Quick win"]').click();
  await panel.page.waitForSelector('li button[aria-label="Quick win"][aria-pressed=true]');
  await panel.click('Tasks');
  await panel.sees('Quick chunks');
  await panel.sees('Open a doc');
  await panel.click('Done');
  await panel.sees('50% · 1 of 2 chunks');
  await panel.doesNotSee('Quick chunks');
});

test('Flowtime: pausing after a long stretch suggests a break, and only with the lens on', async ({ app }) => {
  const { panel } = app;
  const working = () => [{ ...task('Essay'), runningSince: Date.now() - 42 * 60_000, checkAtMs: 60 * 60_000 }];
  await app.saveTasks(working());
  await panel.click('Pause');
  await panel.sees('Paused · Essay');
  await panel.doesNotSee('A break of about');

  await switchOn(app, 'Flowtime');
  await app.saveTasks(working());
  await panel.sees('Now · Essay');
  await panel.click('Pause');
  await panel.sees('You kept going for 42 min. A break of about 8 min would suit that.');
  await panel.click('Resume');
  await panel.doesNotSee('A break of about');
});
