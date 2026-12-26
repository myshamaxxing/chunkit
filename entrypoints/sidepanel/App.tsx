// Side panel: the main screen. Switches between Tasks, one task, Log and Settings.
import { useEffect, useState } from 'react';
import { chunkMinItem, openRequestItem, tasksItem } from '@/src/lib/store';
import { useStored } from '@/src/ui/hooks';
import AddTask from '@/src/ui/AddTask';
import MinutesInput from '@/src/ui/MinutesInput';
import CurrentChunk from '@/src/ui/CurrentChunk';
import LogView from './LogView';
import SettingsView from './SettingsView';
import TaskView from './TaskView';

type View = { name: 'tasks' } | { name: 'task'; id: string; autoSuggest?: boolean } | { name: 'log' } | { name: 'settings' };

export default function App() {
  const tasks = useStored(tasksItem);
  const [view, setView] = useState<View>({ name: 'tasks' });
  const chunkMin = useStored(chunkMinItem);
  const request = useStored(openRequestItem);

  // Text was sent here from the right-click menu: open its task and suggest chunks.
  useEffect(() => {
    if (!request || !tasks?.some((t) => t.id === request.taskId)) return;
    browser.windows.getCurrent().then((w) => {
      if (w.id !== request.windowId) return; // meant for another window's panel
      setView({ name: 'task', id: request.taskId, autoSuggest: true });
      openRequestItem.setValue(null);
    });
  }, [request, tasks]);

  if (!tasks || chunkMin === undefined) return null;

  const openTask = view.name === 'task' ? tasks.find((t) => t.id === view.id) : undefined;

  return (
    <main className="stack p-4">
      <h1 className="text-lg font-semibold">Task Chunker</h1>
      <nav className="row">
        <button className="btn" onClick={() => setView({ name: 'tasks' })}>Tasks</button>
        <button className="btn" onClick={() => setView({ name: 'log' })}>Log</button>
        <button className="btn" onClick={() => setView({ name: 'settings' })}>Settings</button>
      </nav>

      <CurrentChunk tasks={tasks} />

      {(view.name === 'tasks' || view.name === 'task') && (
        <div className="row">
          <span>Make my chunks</span>
          <MinutesInput label="Chunk length" value={chunkMin} onChange={(min) => chunkMinItem.setValue(min)} />
        </div>
      )}

      {view.name === 'log' && <LogView tasks={tasks} />}
      {view.name === 'settings' && <SettingsView />}
      {openTask && (
        <TaskView
          key={openTask.id}
          task={openTask}
          chunkMin={chunkMin}
          autoSuggest={view.name === 'task' && view.autoSuggest === true}
          onOpenSettings={() => setView({ name: 'settings' })}
          onDeleted={() => setView({ name: 'tasks' })}
        />
      )}
      {(view.name === 'tasks' || (view.name === 'task' && !openTask)) && (
        <section className="stack">
          <AddTask onAdded={(id) => setView({ name: 'task', id })} />
          {tasks.length === 0 && (
            <p className="muted">
              No tasks yet. Add one, or select assignment text on any page, right-click it and choose
              “Send to Task Chunker”.
            </p>
          )}
          <ul className="stack">
            {tasks.map((t) => (
              <li key={t.id}>
                <button className="btn w-full text-left" onClick={() => setView({ name: 'task', id: t.id })}>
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
