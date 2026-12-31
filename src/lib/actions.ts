// Starting, pausing and finishing, together with the messages shown afterwards.
import { currentRunMs } from '../core/stopwatch';
import {
  endUndo, findRunning, finishChunk, finishTask, pause, startChunk, startTask, undoFinish,
} from '../core/tasks';
import type { Task } from '../core/types';
import { breakItem, changeTasks, lastDoneItem, lensesItem } from './store';

/** For changes that may stop work: with Flowtime on, remembers how long that stretch was. */
async function changeAndRest(change: (tasks: Task[], now: number) => Task[]) {
  let workedMs = 0;
  await changeTasks((tasks) => {
    const now = Date.now();
    const running = findRunning(tasks);
    const next = change(tasks, now);
    if (running && !findRunning(next)) workedMs = currentRunMs(running.stopwatch, now);
    return next;
  });
  if (workedMs > 0 && (await lensesItem.getValue()).flowtime) await breakItem.setValue(workedMs);
}

async function clearMessages() {
  await lastDoneItem.setValue(null);
  await breakItem.setValue(null);
}

export async function startChunkNow(chunkId: string) {
  await changeTasks((t) => startChunk(t, chunkId, Date.now()));
  await clearMessages();
}

export async function startTaskNow(taskId: string) {
  await changeTasks((t) => startTask(t, taskId, Date.now()));
  await clearMessages();
}

/** Pause a chunk or a task. */
export async function pauseNow(id: string) {
  await changeAndRest((t, now) => pause(t, id, now));
}

export async function finishChunkNow(taskId: string, chunkId: string) {
  await changeAndRest((t, now) => finishChunk(t, chunkId, now));
  await lastDoneItem.setValue({ taskId, chunkId });
}

export async function finishTaskNow(taskId: string) {
  await changeAndRest((t, now) => finishTask(t, taskId, now));
  await lastDoneItem.setValue({ taskId, chunkId: null });
}

export async function undoFinishNow(taskId: string) {
  await changeTasks((t) => undoFinish(t, taskId));
  await lastDoneItem.setValue(null);
}

/** Leaving the message also ends the chance to undo. */
export async function leaveDoneMessage() {
  if (!(await lastDoneItem.getValue())) return;
  await lastDoneItem.setValue(null);
  await changeTasks(endUndo);
}
