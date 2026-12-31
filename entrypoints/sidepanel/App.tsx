// Side panel: the main screen. Switches between Tasks, one task, Log and Settings.
import { useEffect, useState } from 'react';
import { leaveDoneMessage } from '@/src/lib/actions';
import { importsItem, openRequestItem, tasksItem } from '@/src/lib/store';
import { useStored } from '@/src/ui/hooks';
import BreakSuggestion from '@/src/ui/BreakSuggestion';
import CurrentWork from '@/src/ui/CurrentWork';
import DoneMessage from '@/src/ui/DoneMessage';
import LogView from './LogView';
import SettingsView from './SettingsView';
import TaskList from './TaskList';
import TaskView from './TaskView';

type View = { name: 'tasks' } | { name: 'task'; id: string } | { name: 'log' } | { name: 'settings' };

export default function App() {
  const tasks = useStored(tasksItem);
  const [view, setView] = useState<View>({ name: 'tasks' });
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

  if (!tasks || !imports) return null;

  const openTask = view.name === 'task' ? tasks.find((t) => t.id === view.id && t.finishedAt === null) : undefined;

  return (
    <main className="stack p-4">
      <h1 className="text-lg font-semibold">Task Chunker</h1>
      <nav className="row">
        <button className="btn" onClick={() => go({ name: 'tasks' })}>Tasks</button>
        <button className="btn" onClick={() => go({ name: 'log' })}>Log</button>
        <button className="btn" onClick={() => go({ name: 'settings' })}>Settings</button>
      </nav>

      <DoneMessage tasks={tasks} />
      <BreakSuggestion />
      <CurrentWork tasks={tasks} />

      {view.name === 'log' && <LogView tasks={tasks} onOpenTask={(id) => go({ name: 'task', id })} />}
      {view.name === 'settings' && <SettingsView />}
      {openTask && (
        <TaskView
          key={openTask.id}
          task={openTask}
          tasks={tasks}
          onOpenSettings={() => go({ name: 'settings' })}
          onDeleted={() => setView({ name: 'tasks' })}
        />
      )}
      {(view.name === 'tasks' || (view.name === 'task' && !openTask)) && (
        <TaskList
          tasks={tasks}
          imports={imports}
          onOpenTask={(id) => go({ name: 'task', id })}
          onOpenSettings={() => go({ name: 'settings' })}
        />
      )}
    </main>
  );
}
