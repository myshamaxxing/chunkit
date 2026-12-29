// One task: get suggestions, pick chunks, run them.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { formatClock } from '@/src/core/log';
import {
  acceptSuggestions,
  addChunk,
  addDetails,
  applyPlan,
  canFinish,
  chunksInOrder,
  deleteChunk,
  deleteTask,
  editChunk,
  editSuggestion,
  renameTask,
  reopenChunk,
  setDetails,
  setFinalChunk,
  setFinalSuggestion,
  shouldAskForFinalChunk,
  skipFinalChunk,
} from '@/src/core/tasks';
import type { Chunk, Task } from '@/src/core/types';
import { holdDetailsTarget } from '@/src/lib/detailsTarget';
import { addedTextItem, apiKeyItem, changeTasks } from '@/src/lib/store';
import { finishTaskNow, startChunkNow, startTaskNow } from '@/src/lib/actions';
import { suggestChunks, type Sizing } from '@/src/lib/suggest';
import DoneButton from '@/src/ui/DoneButton';
import EditableText from '@/src/ui/EditableText';
import { useStored } from '@/src/ui/hooks';
import MinutesInput from '@/src/ui/MinutesInput';
import TimeLimit from '@/src/ui/TimeLimit';

interface Props {
  task: Task;
  sizing: Sizing;
  /** Ask for suggestions right away, without waiting for a click. */
  autoSuggest: boolean;
  onOpenSettings: () => void;
  onDeleted: () => void;
}

export default function TaskView({ task, sizing, autoSuggest, onOpenSettings, onDeleted }: Props) {
  const apiKey = useStored(apiKeyItem);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // A task that was only a title gets a box for details until it has chunks. Decided on
  // opening, so the box doesn't vanish while it is being filled in.
  const [startedWithoutDetails] = useState(!task.details);
  const showDetailsBox =
    startedWithoutDetails && task.suggestions.length === 0 && task.chunks.length === 0;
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
      const plan = await suggestChunks(apiKey, latest, sizing);
      await changeTasks((t) => applyPlan(t, task.id, plan, sizing.chunkMin));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  }

  const autoStarted = useRef(false);
  useEffect(() => {
    // Not when coming back to it, such as after undoing a finish.
    const untouched = task.suggestions.length === 0 && task.chunks.length === 0 && task.loggedMs === 0;
    if (!autoSuggest || !apiKey || autoStarted.current || !untouched) return;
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
      {task.chunks.length === 0 && <TaskButtons task={task} />}
      {showDetailsBox && (
        <DetailsBox taskId={task.id} value={details} onChange={setDetailsText} onSave={saveDetails} />
      )}
      {!showDetailsBox && task.details && (
        <details>
          <summary>Details</summary>
          <div className="muted whitespace-pre-wrap">
            <EditableText
              type="multiline"
              label="Details"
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

      {shouldAskForFinalChunk(task) && <FinalChunkQuestion task={task} />}
      <ul className="stack">
        {chunksInOrder(task).map((c) => (
          <ChunkRow key={c.id} task={task} chunk={c} />
        ))}
      </ul>
      {task.chunks.length > 0 && canFinish(task) && (
        <div className="box row">
          <span className="flex-1">Every chunk is done.</span>
          <button className="btn" onClick={() => finishTaskNow(task.id)}>Finish</button>
        </div>
      )}

      <AddChunk taskId={task.id} chunkMin={sizing.chunkMin} />
      <button className="btn" onClick={remove}>Delete task</button>
    </section>
  );
}

/** Times the big task itself. The box at the top takes over once it is started. */
function TaskButtons({ task }: { task: Task }) {
  if (task.runningSince !== null || task.paused) return null;
  return (
    <div className="row">
      <button className="btn" onClick={() => startTaskNow(task.id)}>
        {task.loggedMs > 0 ? 'Resume' : 'Start'}
      </button>
      <button className="btn" onClick={() => finishTaskNow(task.id)}>Done</button>
      {task.loggedMs > 0 && <span className="muted">{formatClock(task.loggedMs)} spent</span>}
    </div>
  );
}

function FinalChunkQuestion({ task }: { task: Task }) {
  return (
    <div className="box stack">
      <label className="stack">
        Which chunk finishes this big task?
        <select
          className="input"
          value=""
          onChange={(e) => {
            const { value } = e.target;
            changeTasks((t) => setFinalChunk(t, task.id, value));
          }}
        >
          <option value="" disabled>Choose one, such as handing it in</option>
          {task.chunks.filter((c) => c.doneAt === null).map((c) => (
            <option key={c.id} value={c.id}>{c.title}</option>
          ))}
        </select>
      </label>
      <button className="btn" onClick={() => changeTasks((t) => skipFinalChunk(t, task.id))}>
        Skip this question
      </button>
    </div>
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
      Add details (optional)
      <span className="muted">
        Anything that explains the work: assignment instructions, a project brief or PRD, a rubric,
        an email, or your own notes. Paste it here, or select it on a page, right-click and choose
        “Send to Task Chunker”.
      </span>
      <textarea
        className="input"
        rows={6}
        placeholder="What’s needed, requirements, due date…"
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
      <p>Pick the ones you’ll actually do. Double-click any to change it. Final marks the one that finishes the big task.</p>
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
            label="Time limit"
            value={s.timeLimitMin}
            onChange={(timeLimitMin) => changeTasks((t) => editSuggestion(t, s.id, { timeLimitMin }))}
          />
          {task.finalChunkId === undefined && (
            <label className="row text-sm">
              <input
                type="radio"
                name="final"
                aria-label={`Final chunk: ${s.title}`}
                checked={s.final === true}
                onChange={() => changeTasks((t) => setFinalSuggestion(t, task.id, s.id))}
              />
              Final
            </label>
          )}
        </div>
      ))}
      <div className="row flex-wrap">
        <button
          className="btn"
          disabled={picked.length === 0}
          onClick={() => changeTasks((t) => acceptSuggestions(t, task.id, picked, Date.now()))}
        >
          Add {picked.length} picked
        </button>
        <button className="btn" disabled={loading} onClick={onRetry}>
          {loading ? 'Thinking…' : 'Suggest again'}
        </button>
        <button className="btn" onClick={() => changeTasks((t) => acceptSuggestions(t, task.id, [], Date.now()))}>
          Dismiss
        </button>
      </div>
    </div>
  );
}

function ChunkRow({ task, chunk }: { task: Task; chunk: Chunk }) {
  const final = task.finalChunkId === chunk.id;
  const done = chunk.doneAt !== null;
  const running = chunk.runningSince !== null;
  return (
    <li className="box">
      <p className={done ? 'line-through' : ''}>
        <EditableText
          label="Chunk"
          value={chunk.title}
          onSave={(title) => changeTasks((t) => editChunk(t, chunk.id, { title }, Date.now()))}
        />
      </p>
      <p className="muted">
        {final && 'Final chunk · '}
        <TimeLimit chunk={chunk} />
        {!running && chunk.loggedMs > 0 && ` · ${formatClock(chunk.loggedMs)} spent`}
        {running && ' · running'}
      </p>
      {!running && (
        <div className="row flex-wrap">
          {done ? (
            <button className="btn" onClick={() => changeTasks((t) => reopenChunk(t, chunk.id))}>Undo</button>
          ) : (
            <>
              <button className="btn" onClick={() => startChunkNow(chunk.id)}>
                {chunk.loggedMs > 0 ? 'Resume' : 'Start'}
              </button>
              <DoneButton task={task} chunk={chunk} />
              <button className="btn" onClick={() => changeTasks((t) => deleteChunk(t, chunk.id))}>Remove</button>
              {!final && (
                <button className="btn" onClick={() => changeTasks((t) => setFinalChunk(t, task.id, chunk.id))}>
                  Make final
                </button>
              )}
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
    await changeTasks((t) => addChunk(t, taskId, clean, minutes, Date.now()));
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
        label="Time limit"
        value={minutes}
        onChange={setOwnMinutes}
      />
      <button className="btn">Add</button>
    </form>
  );
}
