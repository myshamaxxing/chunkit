import { expect } from 'vitest';
import { fakeClaude } from './app';
import { test } from './fixture';

const REPLY = { title: 'French Revolution Essay', chunks: ['Find five sources', 'Skip me'] };

test('type a task, add details, get suggestions, and keep only the picked ones', async ({ app }) => {
  const { panel } = app;
  await app.saveApiKey();
  const sent = await fakeClaude(panel.page, REPLY);

  await panel.fill('Big task', 'My essay');
  await panel.click('Add');
  await panel.sees('Got more info?');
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
