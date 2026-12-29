// Starting and finishing, together with the message shown after something is done.
import { endUndo, finishChunk, finishTask, startChunk, startTask, undoFinish } from '../core/tasks';
import { changeTasks, lastDoneItem } from './store';

export async function startChunkNow(chunkId: string) {
  await changeTasks((t) => startChunk(t, chunkId, Date.now()));
  await lastDoneItem.setValue(null);
}

export async function startTaskNow(taskId: string) {
  await changeTasks((t) => startTask(t, taskId, Date.now()));
  await lastDoneItem.setValue(null);
}

export async function finishChunkNow(taskId: string, chunkId: string) {
  await changeTasks((t) => finishChunk(t, chunkId, Date.now()));
  await lastDoneItem.setValue({ taskId, chunkId });
}

export async function finishTaskNow(taskId: string) {
  await changeTasks((t) => finishTask(t, taskId, Date.now()));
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
