// The main screen: add tasks, review imported ones, and see the list through the chosen view.
import { groupTasks, quickChunks, viewsFor } from '@/src/core/lenses';
import type { Import, Task } from '@/src/core/types';
import { lensesItem, listViewItem } from '@/src/lib/store';
import AddTask from '@/src/ui/AddTask';
import { useStored, useToday } from '@/src/ui/hooks';
import { ChunkButtons } from '@/src/ui/WorkButtons';
import Boring from './Boring';
import ImportReview from './ImportReview';
import { AskKinds, AskStars } from './LensAi';
import TaskRows from './TaskRows';
import TaskTagControls from './TaskTagControls';

interface Props {
  tasks: Task[];
  imports: Import[];
  onOpenTask: (taskId: string) => void;
  onOpenSettings: () => void;
}

export default function TaskList({ tasks, imports, onOpenTask, onOpenSettings }: Props) {
  const lenses = useStored(lensesItem);
  const savedView = useStored(listViewItem);
  const day = useToday();
  if (!lenses || !savedView) return null;

  const views = viewsFor(lenses);
  // The saved view's lens may have been switched off since.
  const view = views.some((v) => v.id === savedView) ? savedView : 'list';
  const unfinished = tasks.filter((t) => t.finishedAt === null);
  // Only what this view is about, to keep rows short. The task's own page has everything.
  const shownTags = { stars: lenses.stars, ...(view !== 'list' && { [view]: true }) };

  return (
    <section className="stack">
      <AddTask withFile />
      {imports[0] && (
        <ImportReview key={imports[0].id} imported={imports[0]} onOpenSettings={onOpenSettings} />
      )}
      {views.length > 0 && (
        <div className="row flex-wrap" role="group" aria-label="View">
          {views.map((v) => (
            <button
              key={v.id}
              className={v.id === view ? 'btn bg-gray-200' : 'btn'}
              aria-pressed={v.id === view}
              onClick={() => listViewItem.setValue(v.id)}
            >
              {v.name}
            </button>
          ))}
        </div>
      )}
      {lenses.stars && <AskStars what="tasks" items={unfinished} />}
      {view === 'batches' && <AskKinds items={unfinished.filter((t) => !t.kind)} />}
      {unfinished.length === 0 && (
        <p className="muted">
          No tasks yet. Add one, or select text on any page, right-click it and choose
          “Send to Task Chunker”.
        </p>
      )}
      {view === 'quick' && <QuickChunks tasks={tasks} />}
      {groupTasks(tasks, view, lenses, day).map((group) => (
        <section key={group.heading.split(':')[0]} className="stack">
          {group.heading && <h2 className="font-semibold">{group.heading}</h2>}
          <TaskRows
            tasks={group.tasks}
            onOpenTask={onOpenTask}
            showStars={lenses.stars}
            extra={(task) => (
              <>
                <TaskTagControls task={task} tasks={tasks} lenses={shownTags} />
                <Boring task={task} onOpenTask={onOpenTask} />
              </>
            )}
          />
        </section>
      ))}
    </section>
  );
}

/** Tiny chunks from any task, so one can be done without opening its task. */
function QuickChunks({ tasks }: { tasks: Task[] }) {
  const found = quickChunks(tasks);
  if (found.length === 0) {
    return <p className="muted">Mark a task or chunk with ⚡ if it takes about 2 minutes.</p>;
  }
  return (
    <section className="stack">
      <h2 className="font-semibold">Quick chunks</h2>
      <ul className="stack">
        {found.map(({ task, chunk }) => (
          <li key={chunk.id} className="box">
            <p className="font-semibold">{chunk.title}</p>
            <p className="muted">{task.title}</p>
            <div className="row pt-2"><ChunkButtons task={task} chunk={chunk} /></div>
          </li>
        ))}
      </ul>
    </section>
  );
}
