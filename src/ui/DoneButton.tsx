// Marks a chunk done. If that would finish the big task early, it checks first.
import { useState } from 'react';
import { wouldSkip } from '../core/tasks';
import type { Chunk, Task } from '../core/types';
import { finishChunkNow } from '../lib/actions';

export default function DoneButton({ task, chunk }: { task: Task; chunk: Chunk }) {
  const [asking, setAsking] = useState(false);
  const left = wouldSkip(task, chunk.id);
  const finish = () => finishChunkNow(task.id, chunk.id);

  if (!asking || left === 0) {
    return <button className="btn" onClick={left > 0 ? () => setAsking(true) : finish}>Done</button>;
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
