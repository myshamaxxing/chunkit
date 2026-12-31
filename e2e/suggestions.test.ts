import { expect } from 'vitest';
import { fakeClaude } from './app';
import { test } from './fixture';

const REPLY = { title: 'French Revolution Essay', chunks: [{ title: 'Find five sources' }, { title: 'Skip me' }] };

test('type a task, add details, get suggestions, and keep only the picked ones', async ({ app }) => {
  const { panel } = app;
  await app.saveApiKey();
  const sent = await fakeClaude(panel.page, REPLY);

  await panel.fill('Task', 'My essay');
  await panel.click('Add');
  await panel.openTask();
  await panel.sees('Add details');
  await panel.page.type('textarea', 'Pasted part');
  await app.sendSelection('Selected part');
  await panel.page.waitForFunction(() => document.querySelector('textarea')?.value.includes('Selected part'));

  await panel.click('Suggest chunks');
  await panel.sees('Pick the ones');
  await panel.sees('My essay'); // the user's title stays
  expect(sent).toHaveLength(1);
  expect(sent[0]).toContain('My essay');
  expect(sent[0]).toContain('Pasted part\n\nSelected part');
  expect(sent[0]).not.toContain('minutes');

  await panel.page.click('input[type=checkbox]');
  await panel.click('Add 1 picked');
  await panel.doesNotSee('Skip me');
  await panel.sees('Find five sources');
});

const chunk = (title: string, doneAt: number | null = null) => ({
  id: title, title, loggedMs: 65_000, runningSince: null, doneAt,
});
const essay = [{
  id: 't', title: 'Essay', createdAt: 1, suggestions: [], loggedMs: 0, runningSince: null, finishedAt: null,
  chunks: [chunk('Outline', 5), chunk('Intro'), chunk('Draft')],
}];

test('"Chunk more" swaps unfinished chunks for smaller ones, and keeps done ones and all the time', async ({ app }) => {
  const { panel } = app;
  await app.saveApiKey();
  await app.saveTasks(essay);
  const sent = await fakeClaude(panel.page, { title: '', chunks: [{ title: 'Open a doc' }, { title: 'List points' }, { title: 'Write a line' }] });
  await panel.openTask();
  await panel.click('Chunk more');
  await panel.sees('will replace your unfinished ones');
  expect(sent[0]).toContain('Already done:\n- Outline');
  expect(sent[0]).toContain('break down further:\n- Intro\n- Draft');
  await panel.sees('Draft'); // nothing changes before accepting

  await panel.page.click('input[aria-label="Pick: List points"]');
  await panel.click('Replace with 2');
  await panel.doesNotSee('Draft');
  await panel.doesNotSee('List points');
  await panel.sees('Outline');
  await panel.sees('Write a line');
  await panel.sees('2:10 spent on earlier work');
  await panel.click('Tasks');
  await panel.sees('33% · 1 of 3 chunks · 3:15 spent');
});

test('chunks that cannot get smaller are left as they are', async ({ app }) => {
  const { panel } = app;
  await app.saveApiKey();
  await app.saveTasks(essay);
  await fakeClaude(panel.page, { title: '', chunks: [{ title: 'Intro' }, { title: 'Draft' }] });
  await panel.openTask();
  await panel.click('Chunk more');
  await panel.sees('about as small as they get');
  await panel.sees('Draft');
});
