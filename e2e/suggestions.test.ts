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
  expect(sent[0]).toContain('30 minutes');
  expect(sent[0]).toContain('Target share: 50%');

  await panel.page.click('input[type=checkbox]');
  await panel.click('Add 1 picked');
  await panel.doesNotSee('Skip me');
  await panel.sees('Find five sources');
});

test('with mixed lengths, each suggestion gets its own time limit', async ({ app }) => {
  const { panel } = app;
  await app.saveApiKey();
  const sent = await fakeClaude(panel.page, {
    title: '',
    chunks: [
      { title: 'Skim the notes', minutes: 10 },
      { title: 'Write the draft', minutes: 60 },
      { title: 'Hand it in', minutes: 0 }, // not usable
    ],
  });
  await panel.fill('Task', 'My essay');
  await panel.click('Add');
  await panel.openTask();
  await panel.page.waitForSelector('select');
  await panel.page.select('select[aria-label="Same or mixed lengths"]', 'mixed');
  await panel.click('Suggest chunks');
  await panel.sees('Pick the ones');
  expect(sent[0]).toContain('from 5 to 90 minutes');

  for (const box of await panel.page.$$('input[type=checkbox]')) await box.click();
  await panel.click('Add 3 picked');
  await panel.sees('Time limit: 10 min');
  await panel.sees('Time limit: 60 min');
  await panel.sees('Time limit: 30 min'); // the user's chunk length

  await panel.page.reload(); // the choice is remembered
  await panel.openTask();
  await panel.page.waitForFunction(
    () => document.querySelector<HTMLSelectElement>('select[aria-label^="Same"]')?.value === 'mixed',
  );
});
