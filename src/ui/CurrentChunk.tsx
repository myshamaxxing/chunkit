// The chunk being worked on, with its stopwatch. Stays on screen while paused. Used by popup and side panel.
import { formatClock } from '../core/log';
import { editChunk, elapsedMs, findCurrent, finishChunk, pauseChunk, startChunk } from '../core/tasks';
import type { Task } from '../core/types';
import { changeTasks } from '../lib/store';
import EditableText from './EditableText';
import { useNow } from './hooks';

export default function CurrentChunk({ tasks }: { tasks: Task[] }) {
  const current = findCurrent(tasks);
  const running = current !== null && current.chunk.runningSince !== null;
  const now = useNow(running);
  if (!current) return null;

  const { task, chunk } = current;
  const elapsed = elapsedMs(chunk, now);
  const over = elapsed > chunk.estimateMin * 60_000;

  return (
    <section className="box" aria-label="Current chunk">
      <p className="muted">{running ? 'Now' : 'Paused'} · {task.title}</p>
      <p className="font-semibold">
        <EditableText
          label="Chunk"
          value={chunk.title}
          onSave={(title) => changeTasks((t) => editChunk(t, chunk.id, { title }))}
        />
      </p>
      <p className="text-3xl tabular-nums">{formatClock(elapsed)}</p>
      <p className="muted">
        Time to beat: {chunk.estimateMin} min{over && ' (past it, and that’s okay)'}
      </p>
      <div className="row">
        {running ? (
          <button className="btn" onClick={() => changeTasks((t) => pauseChunk(t, chunk.id, Date.now()))}>
            Pause
          </button>
        ) : (
          <button className="btn" onClick={() => changeTasks((t) => startChunk(t, chunk.id, Date.now()))}>
            Resume
          </button>
        )}
        <button className="btn" onClick={() => changeTasks((t) => finishChunk(t, chunk.id, Date.now()))}>
          Done
        </button>
      </div>
    </section>
  );
}
