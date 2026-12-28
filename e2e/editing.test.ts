import { test } from './fixture';

test('titles, chunks and times can be edited, and everything is still there after reopening', async ({ app }) => {
  const { panel } = app;
  await panel.fill('Chunk length', '45');
  await panel.fill('Big task', 'Esay');
  await panel.click('Add');
  await panel.sees('Got more info?');
  await panel.fill('New chunk', 'Outlin');
  await panel.click('Add');
  await panel.sees('45 min to beat'); // uses the chosen length

  await panel.doubleClickAndType('Esay', 'Essay');
  await panel.page.keyboard.press('Enter');
  await panel.sees('Essay');
  await panel.doubleClickAndType('Outlin', 'Outline');
  await panel.page.keyboard.press('Enter');
  await panel.sees('Outline');
  await panel.doubleClickAndType('45', '20');
  await panel.page.keyboard.press('Enter');
  await panel.sees('20 min to beat');

  await panel.doubleClickAndType('Essay', 'Changed my mind');
  await panel.page.keyboard.press('Escape');
  await panel.sees('Essay');

  await panel.page.reload();
  await panel.openTask();
  await panel.sees('Essay');
  await panel.sees('Outline');
  await panel.sees('20 min to beat');

  await panel.click('Delete task');
  await panel.sees('No tasks yet');
});
