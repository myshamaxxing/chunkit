// Imported text: find its tasks, and let the user pick which ones to keep.
import { useEffect, useState } from 'react';
import { addFound, asOneTask, isTitle, removeImport, renameFound, setFound, splitLines } from '@/src/core/imports';
import type { FoundTask, Import } from '@/src/core/types';
import { findTasks } from '@/src/lib/findTasks';
import { apiKeyItem, changeImports, changeTasks, importsItem } from '@/src/lib/store';
import EditableText from '@/src/ui/EditableText';
import { useStored } from '@/src/ui/hooks';

interface Props {
  imported: Import;
  onOpenSettings: () => void;
}

export default function ImportReview({ imported, onOpenSettings }: Props) {
  const { id, text, found } = imported;
  const apiKey = useStored(apiKeyItem);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  const save = (next: FoundTask[] | null) => changeImports((all) => setFound(all, id, next));
  const dismiss = () => changeImports((all) => removeImport(all, id));

  const waiting = found === null;
  useEffect(() => {
    if (!waiting || apiKey === undefined) return;
    if (!apiKey) {
      save(splitLines(text));
      return;
    }
    let gone = false;
    setError('');
    // One at a time: another window's panel may already be looking through the same text.
    navigator.locks
      .request(`import:${id}`, async () => {
        const latest = (await importsItem.getValue()).find((i) => i.id === id);
        if (!gone && latest?.found === null) await save(await findTasks(apiKey, text));
      })
      .catch((e) => {
        if (!gone) setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
      });
    return () => {
      gone = true;
    };
  }, [waiting, apiKey, attempt]);

  if (found) {
    return (
      // key: start fresh when a new set of tasks arrives
      <Picker
        key={found[0]?.id}
        imported={imported}
        found={found}
        hasKey={Boolean(apiKey)}
        onLookAgain={() => save(null)}
        onOneTask={() => save([asOneTask(text)])}
        onOpenSettings={onOpenSettings}
        onDismiss={dismiss}
      />
    );
  }
  return (
    <section className="box stack" aria-label="Imported text">
      {error ? <p role="alert">{error}</p> : <p role="status">Finding the tasks…</p>}
      <div className="row flex-wrap">
        {error && (
          <>
            <button className="btn" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
            <button className="btn" onClick={() => save(splitLines(text))}>Use each line</button>
            <button className="btn" onClick={() => save([asOneTask(text)])}>Make it one task</button>
          </>
        )}
        <button className="btn" onClick={dismiss}>Dismiss</button>
      </div>
    </section>
  );
}

interface PickerProps {
  imported: Import;
  found: FoundTask[];
  hasKey: boolean;
  onLookAgain: () => void;
  onOneTask: () => void;
  onOpenSettings: () => void;
  onDismiss: () => void;
}

function Picker({ imported, found, hasKey, onLookAgain, onOneTask, onOpenSettings, onDismiss }: PickerProps) {
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const picked = found.filter((f) => pickedIds.includes(f.id));
  const allPicked = picked.length === found.length;

  function toggle(id: string) {
    setPickedIds((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  }

  async function add() {
    setAdding(true); // so a double click can't add them twice
    await changeTasks((tasks) => addFound(tasks, picked, Date.now()));
    await changeImports((all) => removeImport(all, imported.id));
  }

  return (
    <section className="box stack" aria-label="Imported text">
      <p>Pick the tasks to keep. Double-click any to change it.</p>
      {!hasKey && found.length > 1 && (
        <p className="muted">
          Each line is a task here.{' '}
          <button className="underline" onClick={onOpenSettings}>Add your API key</button> to have the
          tasks found for you.
        </p>
      )}
      {found.map((f) => (
        <div key={f.id} className="row items-start">
          <input
            type="checkbox"
            className="mt-1.5"
            aria-label={`Keep: ${f.title}`}
            checked={pickedIds.includes(f.id)}
            onChange={() => toggle(f.id)}
          />
          <div className="min-w-0 flex-1">
            <EditableText
              label="Found task"
              value={f.title}
              onSave={(title) => changeImports((all) => renameFound(all, f.id, title))}
            />
            {f.details && (
              <details className="muted">
                <summary>Details</summary>
                <p className="whitespace-pre-wrap">{f.details}</p>
              </details>
            )}
          </div>
        </div>
      ))}
      <div className="row flex-wrap">
        <button className="btn" disabled={picked.length === 0 || adding} onClick={add}>
          Add {picked.length} picked
        </button>
        {found.length > 1 && (
          <>
            <button className="btn" onClick={() => setPickedIds(allPicked ? [] : found.map((f) => f.id))}>
              {allPicked ? 'Pick none' : 'Pick all'}
            </button>
            <button className="btn" onClick={onOneTask}>Make it one task</button>
          </>
        )}
        {hasKey && !isTitle(imported.text) && (
          <button className="btn" onClick={onLookAgain}>Look again</button>
        )}
        <button className="btn" onClick={onDismiss}>Dismiss</button>
      </div>
    </section>
  );
}
