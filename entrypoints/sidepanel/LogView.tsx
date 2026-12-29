// One row per big task: how far along it is and how long it has taken. Work can be started and
// marked done from here too. Open a row for its chunks.
import { buildLog, formatClock, type LogRow } from '@/src/core/log';
import { deleteTask, findRunning } from '@/src/core/tasks';
import type { Task } from '@/src/core/types';
import { changeTasks } from '@/src/lib/store';
import { useNow } from '@/src/ui/hooks';
import { ChunkButtons, TaskButtons } from '@/src/ui/WorkButtons';

interface Props {
  tasks: Task[];
  onOpenTask: (taskId: string) => void;
}

export default function LogView({ tasks, onOpenTask }: Props) {
  const now = useNow(findRunning(tasks) !== null);
  if (tasks.length === 0) return <p className="muted">Add a big task to see its progress here.</p>;
  return (
    <ul className="stack">
      {buildLog(tasks, now).map((row) => (
        <Row
          key={row.taskId}
          row={row}
          task={tasks.find((t) => t.id === row.taskId)!}
          onOpen={() => onOpenTask(row.taskId)}
        />
      ))}
    </ul>
  );
}

const STATE = { done: 'Done', skipped: 'Skipped', 'not done': 'Not done' };

function Row({ row, task, onOpen }: { row: LogRow; task: Task; onOpen: () => void }) {
  const finished = row.status === 'Finished';

  function remove() {
    if (!confirm(`Delete "${row.title}", its chunks and their logged times?`)) return;
    changeTasks((t) => deleteTask(t, row.taskId));
  }

  return (
    <li className={finished ? 'box bg-gray-100 text-gray-600' : 'box'}>
      <details>
        <summary>
          <span className="font-semibold">{row.title}</span>
          <progress className="block w-full" max={100} value={row.percent} aria-label={`Progress: ${row.title}`} />
          <span className="text-sm">
            {row.percent}%
            {row.chunks.length > 0 && ` · ${row.doneCount} of ${row.chunks.length} chunks`}
            {` · ${formatClock(row.totalMs)} spent · ${row.status}`}
          </span>
        </summary>
        <table className="w-full text-left text-sm">
          <tbody>
            {row.chunks.length > 0 && row.ownMs > 0 && (
              <tr className="border-t"><td>Before chunking</td><td /><td>{formatClock(row.ownMs)}</td></tr>
            )}
            {row.chunks.map((c, i) => (
              <tr key={c.id} className="border-t">
                <td>
                  {c.title}
                  {!finished && (
                    <div className="row pb-1"><ChunkButtons task={task} chunk={task.chunks[i]!} /></div>
                  )}
                </td>
                <td>{STATE[c.state]}</td><td>{formatClock(c.spentMs)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {row.chunks.length === 0 && (
          <p className="text-sm">{finished ? 'Not chunked.' : 'No chunks yet. Open the task to add some.'}</p>
        )}
        {finished && <button className="btn" onClick={remove}>Delete task</button>}
      </details>
      {!finished && (
        <div className="row flex-wrap pt-2">
          <TaskButtons task={task} />
          <button className="btn" onClick={onOpen}>Open task</button>
        </div>
      )}
    </li>
  );
}
