// Background service worker: the right-click menu, a notification when a chunk reaches its
// time limit, and "Still working on this?" when a stopwatch has run far too long.
// Chrome shuts this down when idle, so it keeps no state: only alarms and saved data.
import { isCheckWaiting, wakeTimes } from '@/src/core/stopwatch';
import {
  findRunning, newTaskFromText, pause, pauseForgotten, recoverAfterRestart, stillWorking,
} from '@/src/core/tasks';
import type { Task } from '@/src/core/types';
import { findDetailsTarget } from '@/src/lib/detailsTarget';
import { addedTextItem, changeTasks, openRequestItem, tasksItem } from '@/src/lib/store';

const TIME_UP = 'time-limit-reached';
const CHECK = 'still-working'; // also the notification's id
const PAUSE = 'pause-forgotten';
const MENU = 'chunk-selection';

export default defineBackground(() => {
  tasksItem.watch(schedule);

  browser.runtime.onInstalled.addListener(async () => {
    await browser.contextMenus.removeAll();
    browser.contextMenus.create({ id: MENU, title: 'Send to Task Chunker', contexts: ['selection'] });
    await schedule(await tasksItem.getValue()); // an update may have dropped the alarms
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
    if (alarm.name === TIME_UP) await notifyTimeUp();
    if (alarm.name === CHECK) await askIfStillWorking();
    if (alarm.name === PAUSE) {
      await changeTasks((tasks) => pauseForgotten(tasks, Date.now()));
      await schedule(await tasksItem.getValue());
    }
  });

  // Clicking the notification itself is an answer too: someone is there.
  const answer = () => changeTasks((tasks) => stillWorking(tasks, Date.now()));
  browser.notifications.onClicked.addListener((id) => {
    if (id === CHECK) answer();
  });
  browser.notifications.onButtonClicked.addListener((id, button) => {
    if (id !== CHECK) return;
    if (button === 0) answer();
    else pauseRunning();
  });
});

async function pauseRunning() {
  await changeTasks((tasks) => {
    const running = findRunning(tasks);
    return running ? pause(tasks, (running.chunk ?? running.task).id, Date.now()) : tasks;
  });
}

async function notifyTimeUp() {
  const running = findRunning(await tasksItem.getValue());
  if (!running?.chunk) return;
  await browser.notifications.create({
    type: 'basic',
    iconUrl: browser.runtime.getURL('/icon/128.png'),
    title: `${running.chunk.timeLimitMin} min is up`,
    message: `${running.chunk.title}: finish up, keep going, or take a break.`,
  });
}

async function askIfStillWorking() {
  const tasks = await tasksItem.getValue();
  const running = findRunning(tasks);
  if (!running) return;
  // The computer may have slept through the whole question; then the pause alarm handles it.
  if (!isCheckWaiting(running.stopwatch, Date.now())) return schedule(tasks);
  await browser.notifications.create(CHECK, {
    type: 'basic',
    iconUrl: browser.runtime.getURL('/icon/128.png'),
    title: 'Still working on this?',
    message: `${(running.chunk ?? running.task).title}: click here if you are. Otherwise it pauses in 10 minutes.`,
    buttons: [{ title: 'Still working' }, { title: 'Pause' }],
    requireInteraction: true,
  });
}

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

/** Works out every alarm again from the saved tasks, and takes back a question that no longer applies. */
async function schedule(tasks: Task[]) {
  const now = Date.now();
  const running = findRunning(tasks);
  const times = running && wakeTimes(running.stopwatch, running.limitMin);
  const waiting = running !== null && isCheckWaiting(running.stopwatch, now);

  const setAlarm = (name: string, when: number | null | undefined) =>
    when != null ? browser.alarms.create(name, { when }) : browser.alarms.clear(name);
  const ifAhead = (when: number | null | undefined) => (when != null && when > now ? when : null);
  await Promise.all([
    setAlarm(TIME_UP, ifAhead(times?.timeUp)),
    setAlarm(CHECK, ifAhead(times?.check)),
    setAlarm(PAUSE, times?.pause), // even if it is late, such as after sleep
    waiting ? undefined : browser.notifications.clear(CHECK),
  ]);
}
