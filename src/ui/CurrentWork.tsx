// The chunk or task being worked on, with its stopwatch. Stays on screen while paused.
// Used by popup and side panel.
import { formatClock } from '../core/log';
import { elapsedMs, isCheckWaiting } from '../core/stopwatch';
import { findCurrent, renameChunk, stillWorking } from '../core/tasks';
import type { Task } from '../core/types';
import { finishChunkNow, finishTaskNow, pauseNow, startChunkNow, startTaskNow } from '../lib/actions';
import { changeTasks } from '../lib/store';
import EditableText from './EditableText';
import { useNow } from './hooks';
import RemedyFacts from './RemedyFacts';

export default function CurrentWork({ tasks }: { tasks: Task[] }) {
  const current = findCurrent(tasks);
  const running = current !== null && current.stopwatch.runningSince !== null;
  const now = useNow(running);
  if (!current) return null;

  const { task, chunk, stopwatch } = current;
  const id = chunk?.id ?? task.id;
  const elapsed = elapsedMs(stopwatch, now);

  return (
    <section className="box" aria-label="Current work">
      <p className="muted">{running ? 'Now' : 'Paused'} · {task.title}</p>
      {chunk && (
        <p className="font-semibold">
          <EditableText
            label="Chunk"
            value={chunk.title}
            onSave={(title) => changeTasks((t) => renameChunk(t, chunk.id, title))}
          />
        </p>
      )}
      <RemedyFacts item={chunk ?? task} />
      <p className="text-3xl tabular-nums">{formatClock(elapsed)}</p>
      {isCheckWaiting(stopwatch, now) && (
        <div className="row" role="alert">
          <span>Still working on this?</span>
          <button className="btn" onClick={() => changeTasks((t) => stillWorking(t, Date.now()))}>
            Still working
          </button>
        </div>
      )}
      <div className="row flex-wrap">
        {running ? (
          <button className="btn" onClick={() => pauseNow(id)}>Pause</button>
        ) : (
          <button className="btn" onClick={() => (chunk ? startChunkNow(id) : startTaskNow(id))}>Resume</button>
        )}
        <button className="btn" onClick={() => (chunk ? finishChunkNow(task.id, id) : finishTaskNow(id))}>
          Done
        </button>
      </div>
    </section>
  );
}
