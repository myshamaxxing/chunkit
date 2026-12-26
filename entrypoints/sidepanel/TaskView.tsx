// One task: get suggestions, pick chunks, run them.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { formatClock } from '@/src/core/log';
import {
  acceptSuggestions,
  addChunk,
  addDetails,
  applyPlan,
  cleanEstimate,
  deleteChunk,
  deleteTask,
  editChunk,
  editSuggestion,
  finishChunk,
  renameTask,
  reopenChunk,
  setDetails,
  startChunk,
} from '@/src/core/tasks';
import type { Chunk, Task } from '@/src/core/types';
import { holdDetailsTarget } from '@/src/lib/detailsTarget';
import { addedTextItem, apiKeyItem, changeTasks } from '@/src/lib/store';
import { suggestChunks } from '@/src/lib/suggest';
import EditableText from '@/src/ui/EditableText';
import { useStored } from '@/src/ui/hooks';
import MinutesInput from '@/src/ui/MinutesInput';

interface Props {
  task: Task;
  /** The user's chosen chunk length. */
  chunkMin: number;
  /** Ask for suggestions right away, without waiting for a click. */
  autoSuggest: boolean;
  onOpenSettings: () => void;
  onDeleted: () => void;
}

export default function TaskView({ task, chunkMin, autoSuggest, onOpenSettings, onDeleted }: Props) {
  const apiKey = useStored(apiKeyItem);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // A task the user typed gets a box for more info until it has chunks.
  const fromSelection = Boolean(task.details) && !task.titleSettled;
  const showDetailsBox =
    !fromSelection && task.suggestions.length === 0 && task.chunks.length === 0;
  const [details, setDetailsText] = useState(task.details ?? '');

  function saveDetails(text: string) {
    return changeTasks((t) => addDetails(t, task.id, text));
  }

  async function suggest() {
    if (!apiKey) return;
    setLoading(true);
    setError('');
    try {
      let latest = task;
      if (showDetailsBox) {
        await saveDetails(details);
        latest = { ...task, details: details.trim() || undefined, titleSettled: true };
      }
      const plan = await suggestChunks(apiKey, latest, chunkMin);
      await changeTasks((t) => applyPlan(t, task.id, plan, chunkMin));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  }

  const autoStarted = useRef(false);
  useEffect(() => {
    if (!autoSuggest || !apiKey || autoStarted.current) return;
    autoStarted.current = true; // only once, even if it fails
    suggest();
  }, [autoSuggest, apiKey]);

  async function remove() {
    if (!confirm(`Delete "${task.title}", its chunks and their logged times?`)) return;
    await changeTasks((t) => deleteTask(t, task.id));
    onDeleted();
  }

  return (
    <section className="stack">
      <h2 className="font-semibold">
        <EditableText
          label="Title"
          value={task.title}
          onSave={(title) => changeTasks((t) => renameTask(t, task.id, title))}
        />
      </h2>
      {showDetailsBox && (
        <DetailsBox taskId={task.id} value={details} onChange={setDetailsText} onSave={saveDetails} />
      )}
      {!showDetailsBox && task.details && (
        <details>
          <summary>Assignment text</summary>
          <div className="muted whitespace-pre-wrap">
            <EditableText
              type="multiline"
              label="Assignment text"
              value={task.details}
              onSave={(details) => changeTasks((t) => setDetails(t, task.id, details))}
            />
          </div>
        </details>
      )}

      {task.suggestions.length > 0 ? (
        // key: start fresh when a new set of suggestions arrives
        <Suggestions key={task.suggestions[0]?.id} task={task} loading={loading} onRetry={suggest} />
      ) : apiKey ? (
        <button className="btn" disabled={loading} onClick={suggest}>
          {loading ? 'Thinking…' : 'Suggest chunks'}
        </button>
      ) : (
        apiKey === '' && (
          <p className="muted">
            To get AI suggestions,{' '}
            <button className="underline" onClick={onOpenSettings}>add your API key</button>. Or add
            chunks yourself below.
          </p>
        )
      )}
      {error && <p role="alert">{error}</p>}

      <ul className="stack">
        {task.chunks.map((c) => (
          <ChunkRow key={c.id} chunk={c} />
        ))}
      </ul>

      <AddChunk taskId={task.id} chunkMin={chunkMin} />
      <button className="btn" onClick={remove}>Delete task</button>
    </section>
  );
}

interface DetailsBoxProps {
  taskId: string;
  value: string;
  onChange: (text: string) => void;
  onSave: (text: string) => void;
}

function DetailsBox({ taskId, value, onChange, onSave }: DetailsBoxProps) {
  // While this is on screen, selected text is sent here.
  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    browser.windows.getCurrent().then((w) => {
      if (!gone && w.id !== undefined) stop = holdDetailsTarget(w.id, taskId);
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, [taskId]);

  const added = useStored(addedTextItem);
  const lastAdded = useRef('');
  useEffect(() => {
    if (!added || added.taskId !== taskId || added.id === lastAdded.current) return;
    lastAdded.current = added.id;
    const text = [value.trim(), added.text].filter(Boolean).join('\n\n');
    onChange(text);
    onSave(text);
    addedTextItem.setValue(null);
  }, [added]);

  return (
    <label className="stack">
      Got more info? (optional)
      <span className="muted">
        Paste the assignment details here. Or select them on a page, right-click and choose “Send to
        Task Chunker”.
      </span>
      <textarea
        className="input"
        rows={6}
        placeholder="Instructions, due date, what to hand in…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => onSave(value)}
      />
    </label>
  );
}

interface SuggestionsProps {
  task: Task;
  loading: boolean;
  onRetry: () => void;
}

function Suggestions({ task, loading, onRetry }: SuggestionsProps) {
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const picked = task.suggestions.filter((s) => pickedIds.includes(s.id));

  function toggle(id: string) {
    setPickedIds((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  }

  return (
    <div className="box stack">
      <p>Pick the ones you’ll actually do. Double-click any to change it.</p>
      {task.suggestions.map((s) => (
        <div key={s.id} className="row">
          <input
            type="checkbox"
            aria-label={`Pick: ${s.title}`}
            checked={pickedIds.includes(s.id)}
            onChange={() => toggle(s.id)}
          />
          <span className="flex-1">
            <EditableText
              label="Suggestion"
              value={s.title}
              onSave={(title) => changeTasks((t) => editSuggestion(t, s.id, { title }))}
            />
          </span>
          <MinutesInput
            label="Minutes"
            value={s.estimateMin}
            onChange={(estimateMin) => changeTasks((t) => editSuggestion(t, s.id, { estimateMin }))}
          />
        </div>
      ))}
      <div className="row flex-wrap">
        <button
          className="btn"
          disabled={picked.length === 0}
          onClick={() => changeTasks((t) => acceptSuggestions(t, task.id, picked))}
        >
          Add {picked.length} picked
        </button>
        <button className="btn" disabled={loading} onClick={onRetry}>
          {loading ? 'Thinking…' : 'Suggest again'}
        </button>
        <button className="btn" onClick={() => changeTasks((t) => acceptSuggestions(t, task.id, []))}>
          Dismiss
        </button>
      </div>
    </div>
  );
}

function ChunkRow({ chunk }: { chunk: Chunk }) {
  const done = chunk.doneAt !== null;
  const running = chunk.runningSince !== null;
  return (
    <li className="box">
      <p className={done ? 'line-through' : ''}>
        <EditableText
          label="Chunk"
          value={chunk.title}
          onSave={(title) => changeTasks((t) => editChunk(t, chunk.id, { title }))}
        />
      </p>
      <p className="muted">
        <EditableText
          type="number"
          label="Minutes"
          value={String(chunk.estimateMin)}
          onSave={(min) =>
            changeTasks((t) => editChunk(t, chunk.id, { estimateMin: cleanEstimate(Number(min)) }))
          }
        />{' '}
        min to beat
        {!running && chunk.loggedMs > 0 && ` · ${formatClock(chunk.loggedMs)} spent`}
        {running && ' · running'}
      </p>
      {!running && (
        <div className="row">
          {done ? (
            <button className="btn" onClick={() => changeTasks((t) => reopenChunk(t, chunk.id))}>Undo</button>
          ) : (
            <>
              <button className="btn" onClick={() => changeTasks((t) => startChunk(t, chunk.id, Date.now()))}>
                {chunk.loggedMs > 0 ? 'Resume' : 'Start'}
              </button>
              <button className="btn" onClick={() => changeTasks((t) => finishChunk(t, chunk.id, Date.now()))}>
                Done
              </button>
              <button className="btn" onClick={() => changeTasks((t) => deleteChunk(t, chunk.id))}>Remove</button>
            </>
          )}
        </div>
      )}
    </li>
  );
}

function AddChunk({ taskId, chunkMin }: { taskId: string; chunkMin: number }) {
  const [title, setTitle] = useState('');
  const [ownMinutes, setOwnMinutes] = useState<number | null>(null);
  const [added, setAdded] = useState(0); // redraws the minutes box after each add
  const minutes = ownMinutes ?? chunkMin; // the chosen length, unless changed for this one

  async function submit(e: FormEvent) {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    setTitle('');
    setOwnMinutes(null);
    setAdded((n) => n + 1);
    await changeTasks((t) => addChunk(t, taskId, clean, minutes));
  }

  return (
    <form className="row" onSubmit={submit}>
      <input
        className="input flex-1"
        aria-label="New chunk"
        placeholder="Add a chunk"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <MinutesInput
        key={`${chunkMin}-${added}`}
        label="Minutes"
        value={minutes}
        onChange={setOwnMinutes}
      />
      <button className="btn">Add</button>
    </form>
  );
}
