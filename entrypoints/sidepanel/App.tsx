// Side panel: the main screen. Switches between Tasks, one task, Log and Settings.
import { useEffect, useState } from 'react';
import { targetShare } from '@/src/core/targetShare';
import { leaveDoneMessage } from '@/src/lib/actions';
import { chunkMinItem, importsItem, mixedLengthsItem, openRequestItem, tasksItem } from '@/src/lib/store';
import { useStored } from '@/src/ui/hooks';
import AddTask from '@/src/ui/AddTask';
import MinutesInput from '@/src/ui/MinutesInput';
import CurrentWork from '@/src/ui/CurrentWork';
import DoneMessage from '@/src/ui/DoneMessage';
import ImportReview from './ImportReview';
import LogView from './LogView';
import SettingsView from './SettingsView';
import TaskRows from './TaskRows';
import TaskView from './TaskView';

type View = { name: 'tasks' } | { name: 'task'; id: string } | { name: 'log' } | { name: 'settings' };

export default function App() {
  const tasks = useStored(tasksItem);
  const [view, setView] = useState<View>({ name: 'tasks' });
  const chunkMin = useStored(chunkMinItem);
  const mixed = useStored(mixedLengthsItem);
  const imports = useStored(importsItem);
  const request = useStored(openRequestItem);

  /** Going somewhere else leaves the "Done!" message behind. */
  function go(next: View) {
    setView(next);
    leaveDoneMessage();
  }

  // Text was sent here from the right-click menu: show it, to pick its tasks.
  useEffect(() => {
    if (!request) return;
    browser.windows.getCurrent().then((w) => {
      if (w.id !== request.windowId) return; // meant for another window's panel
      go({ name: 'tasks' });
      openRequestItem.setValue(null);
    });
  }, [request]);

  if (!tasks || !imports || chunkMin === undefined || mixed === undefined) return null;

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

      {openTask && (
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
          onOpenSettings={() => go({ name: 'settings' })}
          onDeleted={() => setView({ name: 'tasks' })}
        />
      )}
      {(view.name === 'tasks' || (view.name === 'task' && !openTask)) && (
        <section className="stack">
          <AddTask withFile />
          {imports[0] && (
            <ImportReview
              key={imports[0].id}
              imported={imports[0]}
              onOpenSettings={() => go({ name: 'settings' })}
            />
          )}
          {unfinished.length === 0 && (
            <p className="muted">
              No tasks yet. Add one, or select text on any page, right-click it and choose
              “Send to Task Chunker”.
            </p>
          )}
          <TaskRows tasks={unfinished} onOpenTask={(id) => go({ name: 'task', id })} />
        </section>
      )}
    </main>
  );
}
