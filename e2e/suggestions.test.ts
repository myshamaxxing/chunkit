import { expect } from 'vitest';
import { fakeClaude } from './app';
import { test } from './fixture';

const REPLY = { title: 'French Revolution Essay', chunks: [{ title: 'Find five sources', final: false }, { title: 'Skip me', final: true }] };

test('type a task, add details, get suggestions, and keep only the picked ones', async ({ app }) => {
  const { panel } = app;
  await app.saveApiKey();
  const sent = await fakeClaude(panel.page, REPLY);

  await panel.fill('Big task', 'My essay');
  await panel.click('Add');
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

test('text selected on a page becomes a task that the AI names and chunks', async ({ app }) => {
  await app.saveApiKey();
  const sent = await fakeClaude(app.panel.page, REPLY);
  await app.sendSelection('Write a 1500-word essay on the French Revolution. Submit a PDF.');
  await app.panel.sees('French Revolution Essay');
  await app.panel.sees('Pick the ones');
  expect(sent).toHaveLength(1);
  expect(sent[0]).toContain('Submit a PDF.');
});

test('without an API key, selected text is still saved as a task', async ({ app }) => {
  await app.sendSelection('Read chapter four');
  await app.panel.sees('Read chapter four');
  await app.panel.sees('add your API key');
});

test('a rejected API key is explained', async ({ app }) => {
  await app.saveApiKey();
  await fakeClaude(app.panel.page, { status: 401 });
  await app.sendSelection('Read chapter four');
  await app.panel.sees('That API key was rejected');
});

test('with mixed lengths, each suggestion gets its own time limit', async ({ app }) => {
  const { panel } = app;
  await app.saveApiKey();
  const sent = await fakeClaude(panel.page, {
    title: '',
    chunks: [
      { title: 'Skim the notes', final: false, minutes: 10 },
      { title: 'Write the draft', final: false, minutes: 60 },
      { title: 'Hand it in', final: true, minutes: 0 }, // not usable
    ],
  });
  await panel.page.select('select[aria-label="Same or mixed lengths"]', 'mixed');
  await panel.fill('Big task', 'My essay');
  await panel.click('Add');
  await panel.click('Suggest chunks');
  await panel.sees('Pick the ones');
  expect(sent[0]).toContain('from 5 to 90 minutes');

  for (const box of await panel.page.$$('input[type=checkbox]')) await box.click();
  await panel.click('Add 3 picked');
  await panel.sees('Time limit: 10 min');
  await panel.sees('Time limit: 60 min');
  await panel.sees('Final chunk · Time limit: 30 min'); // the user's chunk length

  await panel.page.reload(); // the choice is remembered
  await panel.page.waitForFunction(
    () => document.querySelector<HTMLSelectElement>('select[aria-label^="Same"]')?.value === 'mixed',
  );
});

test('a description pasted as the task is named and chunked without asking for details', async ({ app }) => {
  const { panel } = app;
  await app.saveApiKey();
  const sent = await fakeClaude(panel.page, REPLY);
  await panel.page.focus('textarea[aria-label="Big task"]');
  await panel.page.keyboard.sendCharacter('Essay brief\n\nWrite 1500 words. Submit a PDF.');
  await panel.page.keyboard.press('Enter');
  await panel.sees('French Revolution Essay');
  await panel.sees('Pick the ones');
  expect(sent).toHaveLength(1);
  expect(sent[0]).toContain('Essay brief\n\nWrite 1500 words. Submit a PDF.');
  await panel.click('Dismiss');
  await panel.sees('Suggest chunks');
  await panel.doesNotSee('Add details');
});
