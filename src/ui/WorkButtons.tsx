// Start and Done, for a chunk or a whole task. Used by the task page, the log and the current work box.
import { useState } from 'react';
import { unfinishedChunks } from '../core/tasks';
import type { Chunk, Task } from '../core/types';
import { finishChunkNow, finishTaskNow, startChunkNow, startTaskNow } from '../lib/actions';

/** Nothing while it runs: the box at the top has the buttons then. */
export function ChunkButtons({ task, chunk }: { task: Task; chunk: Chunk }) {
  if (chunk.runningSince !== null || chunk.doneAt !== null) return null;
  return (
    <>
      <button className="btn" onClick={() => startChunkNow(chunk.id)}>
        {chunk.loggedMs > 0 ? 'Resume' : 'Start'}
      </button>
      <button className="btn" onClick={() => finishChunkNow(task.id, chunk.id)}>Done</button>
    </>
  );
}

/** A task can only be started while it has no chunks, but it can be marked done at any time. */
export function TaskButtons({ task }: { task: Task }) {
  const chunked = task.chunks.length > 0;
  if (!chunked && task.runningSince !== null) return null;
  return (
    <>
      {!chunked && (
        <button className="btn" onClick={() => startTaskNow(task.id)}>
          {task.loggedMs > 0 ? 'Resume' : 'Start'}
        </button>
      )}
      <FinishButton task={task} />
    </>
  );
}

/** Checks first if some chunks would be skipped. */
function FinishButton({ task }: { task: Task }) {
  const [asking, setAsking] = useState(false);
  const left = unfinishedChunks(task).length;
  const finish = () => finishTaskNow(task.id);

  if (!asking || left === 0) {
    return (
      <button className="btn" onClick={left > 0 ? () => setAsking(true) : finish}>
        {task.chunks.length > 0 ? 'Mark task done' : 'Done'}
      </button>
    );
  }
  return (
    <div className="box stack w-full" role="alert">
      <p>{left === 1 ? '1 chunk isn’t done.' : `${left} chunks aren’t done.`} Finish anyway?</p>
      <div className="row">
        <button className="btn" onClick={finish}>Finish anyway</button>
        <button className="btn" onClick={() => setAsking(false)}>Cancel</button>
      </div>
    </div>
  );
}
