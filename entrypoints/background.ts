// Background service worker: the right-click menu, and a notification when a chunk
// reaches its estimate.
// Chrome shuts this down when idle, so it keeps no state: only alarms and saved data.
import { elapsedMs, findRunning, newTaskFromText, recoverAfterRestart } from '@/src/core/tasks';
import type { Task } from '@/src/core/types';
import { findDetailsTarget } from '@/src/lib/detailsTarget';
import { addedTextItem, changeTasks, openRequestItem, tasksItem } from '@/src/lib/store';

const ALARM = 'estimate-reached';
const MENU = 'chunk-selection';

export default defineBackground(() => {
  tasksItem.watch(scheduleAlarm);

  browser.runtime.onInstalled.addListener(async () => {
    await browser.contextMenus.removeAll();
    browser.contextMenus.create({ id: MENU, title: 'Send to Task Chunker', contexts: ['selection'] });
  });

  browser.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === MENU && info.selectionText?.trim()) {
      sendSelection(info.selectionText, tab?.windowId);
    }
  });

  browser.runtime.onStartup.addListener(() => {
    changeTasks((tasks) => recoverAfterRestart(tasks, Date.now()));
  });

  browser.alarms.onAlarm.addListener(async (alarm) => {
    if (alarm.name !== ALARM) return;
    const running = findRunning(await tasksItem.getValue());
    if (!running) return;
    await browser.notifications.create({
      type: 'basic',
      iconUrl: browser.runtime.getURL('/icon/128.png'),
      title: `${running.chunk.estimateMin} min is up`,
      message: `${running.chunk.title}: finish up, keep going, or take a break.`,
    });
  });
});

async function sendSelection(text: string, tabWindowId: number | undefined) {
  // Some pages, such as PDFs, don't say which window they are in.
  const windowId =
    tabWindowId !== undefined && tabWindowId >= 0
      ? tabWindowId
      : (await browser.windows.getLastFocused()).id;
  if (windowId === undefined) return;

  // Chrome only allows opening the panel straight after the click, so do it before saving.
  const opened = browser.sidePanel.open({ windowId }).then(() => true, () => false);

  const targetId = await findDetailsTarget(windowId);
  if (targetId) {
    await addedTextItem.setValue({ id: crypto.randomUUID(), taskId: targetId, text: text.trim() });
    return;
  }

  const task = newTaskFromText(text, Date.now());
  await changeTasks((tasks) => [task, ...tasks]);
  await openRequestItem.setValue({ taskId: task.id, windowId });

  if (!(await opened)) {
    await browser.notifications.create({
      type: 'basic',
      iconUrl: browser.runtime.getURL('/icon/128.png'),
      title: 'Assignment saved',
      message: 'Click the Task Chunker icon, then Open panel, to see its chunks.',
    });
  }
}

async function scheduleAlarm(tasks: Task[]) {
  const running = findRunning(tasks);
  const now = Date.now();
  const left = running ? running.chunk.estimateMin * 60_000 - elapsedMs(running.chunk, now) : 0;
  if (left > 0) await browser.alarms.create(ALARM, { when: now + left });
  else await browser.alarms.clear(ALARM);
}
