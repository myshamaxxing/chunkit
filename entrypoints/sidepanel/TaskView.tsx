// One task: get suggestions, pick chunks, run them.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { plainTitle } from '@/src/core/boring';
import { formatClock } from '@/src/core/log';
import {
  acceptSuggestions,
  addChunk,
  addDetails,
  applyPlan,
  deleteChunk,
  deleteTask,
  renameChunk,
  renameSuggestion,
  renameTask,
  reopenChunk,
  setDetails,
  tagChunk,
  unfinishedChunks,
} from '@/src/core/tasks';
import type { Lenses } from '@/src/core/lenses';
import type { Chunk, Task } from '@/src/core/types';
import { holdDetailsTarget } from '@/src/lib/detailsTarget';
import { addedTextItem, apiKeyItem, changeTasks, lensesItem } from '@/src/lib/store';
import { suggestChunks } from '@/src/lib/suggest';
import EditableText from '@/src/ui/EditableText';
import { useStored } from '@/src/ui/hooks';
import { ChunkButtons, TaskButtons } from '@/src/ui/WorkButtons';
import Boring from './Boring';
import { AskStars } from './LensAi';
import TaskTagControls, { MarkButtons } from './TaskTagControls';

interface Props {
  task: Task;
  /** All tasks: some lenses depend on the others. */
  tasks: Task[];
  onOpenSettings: () => void;
  onDeleted: () => void;
}

export default function TaskView({ task, tasks, onOpenSettings, onDeleted }: Props) {
  const apiKey = useStored(apiKeyItem);
  const lenses = useStored(lensesItem) ?? {};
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

  // Asking again does the same thing as the first time.
  const unfinished = unfinishedChunks(task);
  const ids = unfinished.length > 0 ? unfinished.map((c) => c.id) : undefined;
  const split = task.suggestions.length > 0 ? task.replacing : ids;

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
      const plan = await suggestChunks(apiKey, latest, { split });
      await changeTasks((t) => applyPlan(t, task.id, plan, split));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  }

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
      <div className="row flex-wrap">
        <TaskButtons task={task} />
        <Boring task={task} />
        {task.runningSince === null && task.loggedMs > 0 && (
          <span className="muted">
            {formatClock(task.loggedMs)} spent{task.chunks.length > 0 && ' on earlier work'}
          </span>
        )}
      </div>
      <TaskTagControls task={task} tasks={tasks} lenses={lenses} />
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
          {loading ? 'Thinking…' : split ? 'Chunk more' : 'Suggest chunks'}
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

      {lenses.stars && <AskStars what="chunks" items={unfinished} goal={plainTitle(task)} />}
      <ul className="stack">
        {task.chunks.map((c) => (
          <ChunkRow key={c.id} task={task} chunk={c} lenses={lenses} />
        ))}
      </ul>

      <AddChunk taskId={task.id} />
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
  const replacing = task.replacing !== undefined;
  const only = task.replacing?.length === 1 && task.chunks.find((c) => c.id === task.replacing![0]);
  const replaced = only ? `“${only.title}”` : 'your unfinished ones';
  const [pickedIds, setPickedIds] = useState(
    // These stand in for chunks the user already has, so leaving one out has to be on purpose.
    replacing ? task.suggestions.map((s) => s.id) : [],
  );
  const picked = task.suggestions.filter((s) => pickedIds.includes(s.id));

  function toggle(id: string) {
    setPickedIds((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  }

  return (
    <div className="box stack">
      <p>
        {replacing
          ? `These smaller chunks will replace ${replaced}. Untick any you don’t need, or double-click to change it.`
          : 'Pick the ones you’ll actually do. Double-click any to change it.'}
      </p>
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
              onSave={(title) => changeTasks((t) => renameSuggestion(t, s.id, title))}
            />
          </span>
        </div>
      ))}
      <div className="row flex-wrap">
        <button
          className="btn"
          disabled={picked.length === 0}
          onClick={() => changeTasks((t) => acceptSuggestions(t, task.id, picked, Date.now()))}
        >
          {replacing ? `Replace with ${picked.length}` : `Add ${picked.length} picked`}
        </button>
        <button className="btn" disabled={loading} onClick={onRetry}>
          {loading ? 'Thinking…' : 'Suggest again'}
        </button>
        <button className="btn" onClick={() => changeTasks((t) => acceptSuggestions(t, task.id, [], Date.now()))}>
          {replacing ? 'Keep my chunks' : 'Dismiss'}
        </button>
      </div>
    </div>
  );
}

function ChunkRow({ task, chunk, lenses }: { task: Task; chunk: Chunk; lenses: Lenses }) {
  const done = chunk.doneAt !== null;
  const running = chunk.runningSince !== null;
  return (
    <li className="box">
      <p className={done ? 'line-through' : ''}>
        <EditableText
          label="Chunk"
          value={chunk.title}
          onSave={(title) => changeTasks((t) => renameChunk(t, chunk.id, title))}
        />
      </p>
      {running && <p className="muted">Running</p>}
      {!running && chunk.loggedMs > 0 && <p className="muted">{formatClock(chunk.loggedMs)} spent</p>}
      {!running && (
        <div className="row flex-wrap">
          {done ? (
            <button className="btn" onClick={() => changeTasks((t) => reopenChunk(t, chunk.id))}>Undo</button>
          ) : (
            <>
              <ChunkButtons task={task} chunk={chunk} />
              <button className="btn" onClick={() => changeTasks((t) => deleteChunk(t, chunk.id))}>Remove</button>
              <MarkButtons
                item={chunk}
                lenses={lenses}
                onChange={(tags) => changeTasks((t) => tagChunk(t, chunk.id, tags))}
              />
              <Boring task={task} chunk={chunk} />
            </>
          )}
        </div>
      )}
    </li>
  );
}

function AddChunk({ taskId }: { taskId: string }) {
  const [title, setTitle] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    setTitle('');
    await changeTasks((t) => addChunk(t, taskId, clean, Date.now()));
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
      <button className="btn">Add</button>
    </form>
  );
}
