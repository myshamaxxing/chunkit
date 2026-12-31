// A list of tasks, shared by the Tasks and Log screens.
import type { ReactNode } from 'react';
import { buildLog } from '@/src/core/log';
import { findRunning } from '@/src/core/tasks';
import type { Task } from '@/src/core/types';
import { useNow } from '@/src/ui/hooks';
import TaskRow from './TaskRow';

interface Props {
  tasks: Task[];
  onOpenTask: (taskId: string) => void;
  showStatus?: boolean;
  showStars?: boolean;
  extra?: (task: Task) => ReactNode;
}

export default function TaskRows({ tasks, onOpenTask, showStatus, showStars, extra }: Props) {
  const now = useNow(findRunning(tasks) !== null);
  return (
    <ul className="stack">
      {buildLog(tasks, now).map((row) => {
        const task = tasks.find((t) => t.id === row.taskId)!;
        return (
          <TaskRow
            key={task.id}
            row={row}
            task={task}
            onOpen={() => onOpenTask(task.id)}
            showStatus={showStatus}
            showStars={showStars}
            extra={extra?.(task)}
          />
        );
      })}
    </ul>
  );
}
