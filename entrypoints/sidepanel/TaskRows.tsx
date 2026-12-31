// A list of tasks, shared by the Tasks and Log screens.
import { buildLog } from '@/src/core/log';
import { findRunning } from '@/src/core/tasks';
import type { Task } from '@/src/core/types';
import { useNow } from '@/src/ui/hooks';
import TaskRow from './TaskRow';

interface Props {
  tasks: Task[];
  onOpenTask: (taskId: string) => void;
  showStatus?: boolean;
}

export default function TaskRows({ tasks, onOpenTask, showStatus }: Props) {
  const now = useNow(findRunning(tasks) !== null);
  return (
    <ul className="stack">
      {buildLog(tasks, now).map((row) => (
        <TaskRow
          key={row.taskId}
          row={row}
          task={tasks.find((t) => t.id === row.taskId)!}
          onOpen={() => onOpenTask(row.taskId)}
          showStatus={showStatus}
        />
      ))}
    </ul>
  );
}
