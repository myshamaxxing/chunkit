// The chunk or big task being worked on, with its stopwatch. Stays on screen while paused.
// Used by popup and side panel.
import { formatClock } from '../core/log';
import { elapsedMs, isCheckWaiting } from '../core/stopwatch';
import { editChunk, findCurrent, pause, stillWorking } from '../core/tasks';
import type { Task } from '../core/types';
import { finishTaskNow, startChunkNow, startTaskNow } from '../lib/actions';
import { changeTasks } from '../lib/store';
import DoneButton from './DoneButton';
import EditableText from './EditableText';
import { useNow } from './hooks';
import TimeLimit from './TimeLimit';

export default function CurrentWork({ tasks }: { tasks: Task[] }) {
  const current = findCurrent(tasks);
  const running = current !== null && current.stopwatch.runningSince !== null;
  const now = useNow(running);
  if (!current) return null;

  const { task, chunk, stopwatch } = current;
  const id = chunk?.id ?? task.id;
  const elapsed = elapsedMs(stopwatch, now);
  const over = chunk !== null && elapsed > chunk.timeLimitMin * 60_000;

  return (
    <section className="box" aria-label="Current work">
      <p className="muted">{running ? 'Now' : 'Paused'} · {task.title}</p>
      {chunk && (
        <p className="font-semibold">
          <EditableText
            label="Chunk"
            value={chunk.title}
            onSave={(title) => changeTasks((t) => editChunk(t, chunk.id, { title }, Date.now()))}
          />
        </p>
      )}
      <p className="text-3xl tabular-nums">{formatClock(elapsed)}</p>
      {chunk && (
        <p className="muted">
          <TimeLimit chunk={chunk} />{over && ' (past it, and that’s okay)'}
        </p>
      )}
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
          <button className="btn" onClick={() => changeTasks((t) => pause(t, id, Date.now()))}>Pause</button>
        ) : (
          <button className="btn" onClick={() => (chunk ? startChunkNow(id) : startTaskNow(id))}>Resume</button>
        )}
        {chunk ? (
          <DoneButton key={chunk.id} task={task} chunk={chunk} />
        ) : (
          <button className="btn" onClick={() => finishTaskNow(id)}>Done</button>
        )}
      </div>
    </section>
  );
}
