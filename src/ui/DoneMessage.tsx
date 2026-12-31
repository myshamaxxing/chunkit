// Shown right after a chunk or task is done. Used by popup and side panel.
import { totalMs } from '../core/log';
import { chunksDoneToday, doneMessage } from '../core/praise';
import type { Task } from '../core/types';
import { leaveDoneMessage, undoFinishNow } from '../lib/actions';
import { lastDoneItem } from '../lib/store';
import { useStored } from './hooks';

export default function DoneMessage({ tasks }: { tasks: Task[] }) {
  const last = useStored(lastDoneItem);
  const task = last && tasks.find((t) => t.id === last.taskId);
  if (!last || !task) return null;

  const chunk = task.chunks.find((c) => c.id === last.chunkId);
  // Undone or removed since.
  if (last.chunkId === null ? task.finishedAt === null : !chunk || chunk.doneAt === null) return null;

  const now = Date.now();
  const today = chunksDoneToday(tasks, now);
  return (
    <section className="box stack" role="status">
      <p className="font-semibold">
        {chunk ? doneMessage(chunk.loggedMs, chunk.toBeatMs) : doneMessage(totalMs(task, now), task.toBeatMs)}
      </p>
      {task.finishedAt !== null && <p>You finished “{task.title}”.</p>}
      {today > 0 && <p className="muted">{today} {today === 1 ? 'chunk' : 'chunks'} done today.</p>}
      <div className="row">
        {task.undo && <button className="btn" onClick={() => undoFinishNow(task.id)}>Undo finish</button>}
        <button className="btn" onClick={leaveDoneMessage}>OK</button>
      </div>
    </section>
  );
}
