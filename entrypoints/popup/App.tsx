// Popup: the small window from the toolbar icon. Quick actions only.
import { useEffect, useState } from 'react';
import { tasksItem } from '@/src/lib/store';
import AddTask from '@/src/ui/AddTask';
import { useStored } from '@/src/ui/hooks';
import BreakSuggestion from '@/src/ui/BreakSuggestion';
import CurrentWork from '@/src/ui/CurrentWork';
import DoneMessage from '@/src/ui/DoneMessage';

export default function App() {
  const tasks = useStored(tasksItem);
  const [added, setAdded] = useState<'task' | 'import'>();
  const [windowId, setWindowId] = useState<number>();

  // Looked up early: the panel may only be opened directly inside the click.
  useEffect(() => {
    browser.windows.getCurrent().then((w) => setWindowId(w.id));
  }, []);

  function openPanel() {
    if (windowId === undefined) return;
    browser.sidePanel.open({ windowId }).then(() => window.close());
  }

  if (!tasks) return null;
  return (
    <main className="stack w-[380px] p-4">
      <h1 className="text-lg font-semibold">Task Chunker</h1>
      <DoneMessage tasks={tasks} />
      <BreakSuggestion />
      <CurrentWork tasks={tasks} />
      <AddTask onAdded={setAdded} />
      {added && (
        <p role="status">
          {added === 'task' ? 'Added to your list.' : 'Saved. Open the panel to pick its tasks.'}
        </p>
      )}
      <button className="btn" onClick={openPanel}>Open panel</button>
    </main>
  );
}
