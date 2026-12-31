import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect } from 'vitest';
import { fakeClaude, type openApp } from './app';
import { test } from './fixture';

type Panel = Awaited<ReturnType<typeof openApp>>['panel'];

const EMAIL = 'Hi! Before Friday, please email Jo about the room.\nAlso the poster needs a new date.';
const FOUND = {
  tasks: [
    { title: 'Email Jo about the room', details: 'Before Friday' },
    { title: 'Fix the poster', details: '' },
  ],
};

async function upload({ page }: Panel, name: string, content: string | Uint8Array) {
  const folder = await mkdtemp(join(tmpdir(), 'chunker-'));
  try {
    await writeFile(join(folder, name), content);
    const input = (await page.waitForSelector('input[type=file]'))!;
    await (input as Awaited<ReturnType<typeof page.waitForSelector<'input'>>>)!.uploadFile(join(folder, name));
    await page.waitForFunction(() => document.querySelector<HTMLInputElement>('input[type=file]')?.value === '');
  } finally {
    await rm(folder, { recursive: true });
  }
}

test('one typed line goes straight on the list', async ({ app }) => {
  await app.saveApiKey();
  const sent = await fakeClaude(app.panel.page, FOUND);
  await app.panel.fill('Task', 'Buy milk');
  await app.panel.page.keyboard.press('Enter');
  await app.panel.sees('Buy milk');
  await app.panel.doesNotSee('Pick the tasks');
  expect(sent).toHaveLength(0);
});

test('tasks found in pasted text are only added once picked, and the choice survives closing the panel', async ({ app }) => {
  const { panel } = app;
  await app.saveApiKey();
  const sent = await fakeClaude(panel.page, FOUND);
  await panel.paste('Task', EMAIL);
  await panel.click('Add');
  await panel.sees('Pick the tasks to keep');
  await panel.sees('No tasks yet');
  expect(sent).toHaveLength(1);
  expect(sent[0]).toContain(EMAIL);

  await panel.page.reload();
  await panel.sees('Pick the tasks to keep');
  await panel.doubleClickAndType('Email Jo about the room', 'Email Jo');
  await panel.page.keyboard.press('Enter');
  await panel.page.locator('input[aria-label="Keep: Email Jo"]').click(); // waits for the new title
  await panel.click('Add 1 picked');
  await panel.doesNotSee('Pick the tasks');
  await panel.sees('Email Jo');
  await panel.doesNotSee('Fix the poster');
  expect(sent).toHaveLength(1); // not looked through twice

  await panel.openTask();
  await panel.page.click('summary');
  await panel.sees('Before Friday');
  await panel.sees('Suggest chunks'); // nothing is chunked until asked
});

test('without an API key, each line of a .txt file is a task to pick', async ({ app }) => {
  const { panel } = app;
  await upload(panel, 'list.txt', '- Buy milk\n- Call Sam\n');
  await panel.sees('Pick the tasks to keep');
  await panel.sees('Add your API key');
  await panel.click('Pick all');
  await panel.click('Add 2 picked');
  await panel.doesNotSee('Pick the tasks');
  await panel.sees('Buy milk');
  await panel.sees('Call Sam');
});

test('files that are not usable text are refused', async ({ app }) => {
  await upload(app.panel, 'photo.png', 'text');
  await app.panel.sees('Choose a .txt file.');
  await upload(app.panel, 'fake.txt', new Uint8Array([65, 0, 66]));
  await app.panel.sees('Choose a .txt file.');
  await upload(app.panel, 'empty.txt', '\n');
  await app.panel.sees('That file is empty.');
  await upload(app.panel, 'long.txt', 'a '.repeat(30_000));
  await app.panel.sees('That’s too long.');
});

test('text sent from a page opens for review, and an assignment stays one task with all its text', async ({ app }) => {
  const { panel } = app;
  const assignment = 'Write a 1500-word essay on the French Revolution.\nUse five sources.\nSubmit a PDF.';
  await app.saveApiKey();
  await fakeClaude(panel.page, { tasks: [{ title: 'Write the French Revolution essay', details: 'Five sources' }] });
  await panel.click('Settings');
  await app.sendSelection(assignment);
  await panel.sees('Pick the tasks to keep');
  await panel.page.click('input[type=checkbox]');
  await panel.click('Add 1 picked');
  await panel.openTask();
  await panel.page.click('summary');
  await panel.sees('Submit a PDF.');
});

test('if the AI fails, it says why and the text can still be used', async ({ app }) => {
  const { panel } = app;
  await app.saveApiKey();
  await fakeClaude(panel.page, { status: 401 });
  await app.sendSelection('Read chapter four\nEmail Jo');
  await panel.sees('That API key was rejected');
  await panel.click('Use each line');
  await panel.sees('Email Jo');
  await panel.click('Make it one task');
  await panel.sees('Add 0 picked');
  await panel.sees('Read chapter four');
  await panel.click('Dismiss');
  await panel.sees('No tasks yet');
  await panel.doesNotSee('Read chapter four');
});

test('text pasted in the popup waits for review in the panel', async ({ app }) => {
  const popup = await app.openPopup();
  await popup.paste('Task', 'Buy milk\nCall Sam');
  await popup.click('Add');
  await popup.sees('Open the panel to pick its tasks.');
  await app.panel.page.bringToFront();
  await app.panel.sees('Pick the tasks to keep');
  await app.panel.sees('Call Sam');
});
