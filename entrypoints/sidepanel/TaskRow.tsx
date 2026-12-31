// One task in the list or the log. It can be worked on here, and opened out to show its chunks.
import type { ReactNode } from 'react';
import { formatClock, type LogRow } from '@/src/core/log';
import { deleteTask } from '@/src/core/tasks';
import type { Task } from '@/src/core/types';
import { changeTasks } from '@/src/lib/store';
import { ChunkButtons, TaskButtons } from '@/src/ui/WorkButtons';

const STATE = { done: 'Done', skipped: 'Skipped', 'not done': 'Not done' };

interface Props {
  row: LogRow;
  task: Task;
  onOpen: () => void;
  /** The log says whether each task is finished. The list only has unfinished ones. */
  showStatus?: boolean;
  /** Mark the chunks that matter most. */
  showStars?: boolean;
  /** More controls, from the lenses that are on. */
  extra?: ReactNode;
}

export default function TaskRow({ row, task, onOpen, showStatus = false, showStars = false, extra }: Props) {
  const finished = row.status === 'Finished';
  const chunked = row.chunks.length > 0;

  function remove() {
    if (!confirm(`Delete "${row.title}", its chunks and their logged times?`)) return;
    changeTasks((t) => deleteTask(t, row.taskId));
  }

  const facts = [
    (chunked || showStatus) && `${row.percent}%`,
    chunked && `${row.doneCount} of ${row.chunks.length} chunks`,
    (row.totalMs > 0 || showStatus) && `${formatClock(row.totalMs)} spent`,
    showStatus && row.status,
  ].filter(Boolean);

  const heading = (
    <>
      <span className="font-semibold">{row.title}</span>
      {chunked && (
        <progress className="block w-full" max={100} value={row.percent} aria-label={`Progress: ${row.title}`} />
      )}
      {facts.length > 0 && <span className="muted block">{facts.join(' · ')}</span>}
    </>
  );

  return (
    <li className={finished ? 'box bg-gray-100 text-gray-600' : 'box'}>
      {chunked ? (
        <details>
          <summary>{heading}</summary>
          <table className="w-full text-left text-sm">
            <tbody>
              {row.ownMs > 0 && (
                <tr className="border-t"><td>Earlier work</td><td /><td>{formatClock(row.ownMs)}</td></tr>
              )}
              {row.chunks.map((c, i) => (
                <tr key={c.id} className="border-t">
                  <td>
                    {showStars && task.chunks[i]!.starred && '⭐ '}{c.title}
                    {!finished && (
                      <div className="row pb-1"><ChunkButtons task={task} chunk={task.chunks[i]!} /></div>
                    )}
                  </td>
                  <td>{STATE[c.state]}</td><td>{formatClock(c.spentMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      ) : (
        heading
      )}
      <div className="row flex-wrap pt-2">
        {finished ? (
          <button className="btn" onClick={remove}>Delete task</button>
        ) : (
          <>
            <TaskButtons task={task} />
            <button className="btn" onClick={onOpen}>Open</button>
            {extra}
          </>
        )}
      </div>
    </li>
  );
}
