// What has been finished and how long it took. The filter also shows unfinished tasks.
import { useState } from 'react';
import type { Task } from '@/src/core/types';
import TaskRows from './TaskRows';

type Filter = 'finished' | 'unfinished' | 'all';

const EMPTY: Record<Filter, string> = {
  finished: 'Nothing finished yet. Tasks you mark done show up here.',
  unfinished: 'No unfinished tasks.',
  all: 'No tasks yet.',
};

interface Props {
  tasks: Task[];
  onOpenTask: (taskId: string) => void;
}

export default function LogView({ tasks, onOpenTask }: Props) {
  const [filter, setFilter] = useState<Filter>('finished');
  const shown = tasks.filter((t) => filter === 'all' || (t.finishedAt !== null) === (filter === 'finished'));
  return (
    <section className="stack">
      <label className="row">
        Show
        <select className="input" value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
          <option value="finished">Finished</option>
          <option value="unfinished">Unfinished</option>
          <option value="all">All</option>
        </select>
      </label>
      {shown.length === 0 && <p className="muted">{EMPTY[filter]}</p>}
      <TaskRows tasks={shown} onOpenTask={onOpenTask} showStatus />
    </section>
  );
}
