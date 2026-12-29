// Side panel: the main screen. Switches between Tasks, one task, Log and Settings.
import { useEffect, useState } from 'react';
import { targetShare } from '@/src/core/targetShare';
import { leaveDoneMessage } from '@/src/lib/actions';
import { chunkMinItem, mixedLengthsItem, openRequestItem, tasksItem } from '@/src/lib/store';
import { useStored } from '@/src/ui/hooks';
import AddTask from '@/src/ui/AddTask';
import MinutesInput from '@/src/ui/MinutesInput';
import CurrentWork from '@/src/ui/CurrentWork';
import DoneMessage from '@/src/ui/DoneMessage';
import LogView from './LogView';
import SettingsView from './SettingsView';
import TaskView from './TaskView';

type View = { name: 'tasks' } | { name: 'task'; id: string; autoSuggest?: boolean } | { name: 'log' } | { name: 'settings' };

export default function App() {
  const tasks = useStored(tasksItem);
  const [view, setView] = useState<View>({ name: 'tasks' });
  const chunkMin = useStored(chunkMinItem);
  const mixed = useStored(mixedLengthsItem);
  const request = useStored(openRequestItem);

  /** Going somewhere else leaves the "Done!" message behind. */
  function go(next: View) {
    setView(next);
    leaveDoneMessage();
  }

  // Text was sent here from the right-click menu: open its task and suggest chunks.
  useEffect(() => {
    if (!request || !tasks?.some((t) => t.id === request.taskId)) return;
    browser.windows.getCurrent().then((w) => {
      if (w.id !== request.windowId) return; // meant for another window's panel
      go({ name: 'task', id: request.taskId, autoSuggest: true });
      openRequestItem.setValue(null);
    });
  }, [request, tasks]);

  if (!tasks || chunkMin === undefined || mixed === undefined) return null;

  const unfinished = tasks.filter((t) => t.finishedAt === null);
  const openTask = view.name === 'task' ? unfinished.find((t) => t.id === view.id) : undefined;

  return (
    <main className="stack p-4">
      <h1 className="text-lg font-semibold">Task Chunker</h1>
      <nav className="row">
        <button className="btn" onClick={() => go({ name: 'tasks' })}>Tasks</button>
        <button className="btn" onClick={() => go({ name: 'log' })}>Log</button>
        <button className="btn" onClick={() => go({ name: 'settings' })}>Settings</button>
      </nav>

      <DoneMessage tasks={tasks} />
      <CurrentWork tasks={tasks} />

      {(view.name === 'tasks' || view.name === 'task') && (
        <div className="row">
          <span>Make my chunks</span>
          <MinutesInput label="Chunk length" value={chunkMin} onChange={(min) => chunkMinItem.setValue(min)} />
          <select
            className="input"
            aria-label="Same or mixed lengths"
            value={mixed ? 'mixed' : 'same'}
            onChange={(e) => mixedLengthsItem.setValue(e.target.value === 'mixed')}
          >
            <option value="same">Same length</option>
            <option value="mixed">Mixed lengths</option>
          </select>
        </div>
      )}

      {view.name === 'log' && <LogView tasks={tasks} onOpenTask={(id) => go({ name: 'task', id })} />}
      {view.name === 'settings' && <SettingsView />}
      {openTask && (
        <TaskView
          key={openTask.id}
          task={openTask}
          sizing={{ chunkMin, mixed, targetShare: targetShare(tasks) }}
          autoSuggest={view.name === 'task' && view.autoSuggest === true}
          onOpenSettings={() => go({ name: 'settings' })}
          onDeleted={() => setView({ name: 'tasks' })}
        />
      )}
      {(view.name === 'tasks' || (view.name === 'task' && !openTask)) && (
        <section className="stack">
          <AddTask onAdded={({ id, details }) => go({ name: 'task', id, autoSuggest: Boolean(details) })} />
          {unfinished.length === 0 && (
            <p className="muted">
              No tasks yet. Add one, or select a description on any page, right-click it and choose
              “Send to Task Chunker”.
            </p>
          )}
          <ul className="stack">
            {unfinished.map((t) => (
              <li key={t.id}>
                <button className="btn w-full text-left" onClick={() => go({ name: 'task', id: t.id })}>
                  {t.title}
                  <span className="muted block">
                    {t.chunks.filter((c) => c.doneAt !== null).length} of {t.chunks.length} chunks done
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
