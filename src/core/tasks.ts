// Every change to the task list is a function here: old list in, new list out.
import * as watch from './stopwatch';
import type { Chunk, Plan, Stopwatch, Suggestion, Task } from './types';

export const MAX_TIME_LIMIT_MIN = 480;
export const DEFAULT_CHUNK_MIN = 30;

export function cleanTimeLimit(min: number): number {
  if (!Number.isFinite(min)) return 10;
  return Math.min(MAX_TIME_LIMIT_MIN, Math.max(1, Math.round(min)));
}

function newChunk(title: string, timeLimitMin: number): Chunk {
  return {
    id: crypto.randomUUID(),
    title,
    timeLimitMin: cleanTimeLimit(timeLimitMin),
    loggedMs: 0,
    runningSince: null,
    doneAt: null,
  };
}

export function newTask(title: string, now: number): Task {
  return {
    id: crypto.randomUUID(), title, createdAt: now, suggestions: [], chunks: [],
    loggedMs: 0, runningSince: null, finishedAt: null,
  };
}

const MAX_TITLE = 60;
/** Longer than this, or on several lines, is a description rather than a title. */
const MAX_TYPED_TITLE = 100;

/** A short first line above the rest is a heading, so use it. Otherwise use the opening words. */
function provisionalTitle(text: string): string {
  const [first = '', ...rest] = text.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (rest.length > 0 && first.length <= MAX_TYPED_TITLE) return first.replace(/^#+ /, '');
  const words = [first, ...rest].join(' ');
  if (words.length <= MAX_TITLE) return words;
  return `${words.slice(0, MAX_TITLE).replace(/\s+\S*$/, '').replace(/[.,;:]+$/, '')}…`;
}

/** A task made from a description. Its title is a stand-in until the AI names it. */
export function newTaskFromText(text: string, now: number): Task {
  const details = text.trim();
  return { ...newTask(provisionalTitle(details), now), details };
}

/** What was typed or pasted as a big task: a title, or a whole description. */
export function newTaskFromInput(text: string, now: number): Task {
  const clean = text.trim();
  const isTitle = clean.length <= MAX_TYPED_TITLE && !clean.includes('\n');
  return isTitle ? newTask(clean, now) : newTaskFromText(clean, now);
}

/** Every change to one task goes through here or mapWatches, so a finished one can't be changed. */
function updateTask(tasks: Task[], taskId: string, change: (t: Task) => Task): Task[] {
  return tasks.map((t) => (t.id === taskId && t.finishedAt === null ? change(t) : t));
}

function updateChunk(tasks: Task[], chunkId: string, change: (c: Chunk) => Chunk): Task[] {
  return tasks.map((t) =>
    t.finishedAt === null && t.chunks.some((c) => c.id === chunkId)
      ? { ...t, chunks: t.chunks.map((c) => (c.id === chunkId ? change(c) : c)) }
      : t,
  );
}

/** Applies a change to every stopwatch: each unfinished big task's own, and its chunks'. */
function mapWatches(
  tasks: Task[],
  change: <T extends Stopwatch & { id: string }>(w: T, limitMin: number | null) => T,
): Task[] {
  return tasks.map((t) =>
    t.finishedAt !== null
      ? t
      : { ...change(t, null), chunks: t.chunks.map((c) => change(c, c.timeLimitMin)) },
  );
}

export function deleteTask(tasks: Task[], taskId: string): Task[] {
  return tasks.filter((t) => t.id !== taskId);
}

// --- Editing ---

export function renameTask(tasks: Task[], taskId: string, title: string): Task[] {
  return updateTask(tasks, taskId, (t) => ({ ...t, title, titleSettled: true }));
}

export function setDetails(tasks: Task[], taskId: string, details: string): Task[] {
  return updateTask(tasks, taskId, (t) => ({ ...t, details }));
}

/** Details added to a task the user typed, so the title is already theirs. */
export function addDetails(tasks: Task[], taskId: string, details: string): Task[] {
  return updateTask(tasks, taskId, (t) => ({
    ...t,
    details: details.trim() || undefined,
    titleSettled: true,
  }));
}

type Editable = Partial<Pick<Chunk, 'title' | 'timeLimitMin'>>;

/** A done chunk keeps its time limit, so the record of beating it stays true. */
export function editChunk(tasks: Task[], chunkId: string, change: Editable, now: number): Task[] {
  return updateChunk(tasks, chunkId, (c) => {
    const { timeLimitMin, ...rest } = change;
    if (timeLimitMin === undefined || c.doneAt !== null) return { ...c, ...rest };
    return watch.moveCheck({ ...c, ...rest, timeLimitMin }, timeLimitMin, now);
  });
}

export function editSuggestion(tasks: Task[], suggestionId: string, change: Editable): Task[] {
  return tasks.map((t) =>
    t.finishedAt !== null
      ? t
      : { ...t, suggestions: t.suggestions.map((s) => (s.id === suggestionId ? { ...s, ...change } : s)) },
  );
}

// --- Suggestions ---

/**
 * Save the AI's ideas. Ones without a usable time limit get the user's chunk length.
 * A title the user wrote is never replaced, and neither is a final chunk.
 */
export function applyPlan(tasks: Task[], taskId: string, plan: Plan, chunkMin: number): Task[] {
  const marked = plan.chunks.filter((c) => c.final);
  const final = marked.length === 1 ? marked[0] : plan.chunks.at(-1);
  return updateTask(tasks, taskId, (t) => {
    const suggestions: Suggestion[] = plan.chunks.map((c) => ({
      id: crypto.randomUUID(),
      title: c.title,
      timeLimitMin: cleanTimeLimit(c.timeLimitMin ?? chunkMin),
      final: t.finalChunkId === undefined && c === final,
    }));
    return t.details && !t.titleSettled && plan.title
      ? { ...t, suggestions, title: plan.title, titleSettled: true }
      : { ...t, suggestions };
  });
}

export function setFinalSuggestion(tasks: Task[], taskId: string, suggestionId: string): Task[] {
  return updateTask(tasks, taskId, (t) => ({
    ...t,
    suggestions: t.suggestions.map((s) => ({ ...s, final: s.id === suggestionId })),
  }));
}

/** The first chunks stop the big task's own stopwatch. The time on it is kept. */
function withChunks(task: Task, added: Chunk[], now: number): Task {
  if (added.length === 0) return task;
  return { ...watch.stop(task, now), chunks: [...task.chunks, ...added] };
}

/** Turn the picked suggestions into chunks and drop the rest. */
export function acceptSuggestions(tasks: Task[], taskId: string, picked: Suggestion[], now: number): Task[] {
  return updateTask(tasks, taskId, (t) => {
    const chunks = picked.map((s) => ({ ...newChunk(s.title, s.timeLimitMin), fromAi: true }));
    const final = chunks[picked.findIndex((s) => s.final)]?.id;
    return {
      ...withChunks(t, chunks, now),
      suggestions: [],
      finalChunkId: t.finalChunkId ?? final,
    };
  });
}

export function addChunk(
  tasks: Task[], taskId: string, title: string, timeLimitMin: number, now: number,
): Task[] {
  return updateTask(tasks, taskId, (t) => withChunks(t, [newChunk(title, timeLimitMin)], now));
}

export function deleteChunk(tasks: Task[], chunkId: string): Task[] {
  return tasks.map((t) =>
    t.finishedAt !== null
      ? t
      : {
          ...t,
          chunks: t.chunks.filter((c) => c.id !== chunkId),
          finalChunkId: t.finalChunkId === chunkId ? undefined : t.finalChunkId,
        },
  );
}

// --- Final chunk ---

/** Choose or move it. A chunk that is already done can't be the one that finishes the task. */
export function setFinalChunk(tasks: Task[], taskId: string, chunkId: string): Task[] {
  return updateTask(tasks, taskId, (t) =>
    t.chunks.some((c) => c.id === chunkId && c.doneAt === null) ? { ...t, finalChunkId: chunkId } : t,
  );
}

export function skipFinalChunk(tasks: Task[], taskId: string): Task[] {
  return updateTask(tasks, taskId, (t) => ({ ...t, finalChunkSkipped: true }));
}

export function shouldAskForFinalChunk(task: Task): boolean {
  return (
    task.finalChunkId === undefined && !task.finalChunkSkipped &&
    task.chunks.some((c) => c.doneAt === null)
  );
}

/** Chunks in the order to show them: the final one at the bottom. */
export function chunksInOrder(task: Task): Chunk[] {
  const isFinal = (c: Chunk) => c.id === task.finalChunkId;
  return [...task.chunks.filter((c) => !isFinal(c)), ...task.chunks.filter(isFinal)];
}

/** How many chunks would be skipped by doing this one now. */
export function wouldSkip(task: Task, chunkId: string): number {
  if (task.finalChunkId !== chunkId) return 0;
  return task.chunks.filter((c) => c.id !== chunkId && c.doneAt === null).length;
}

// --- Stopwatch: one thing at a time, across chunks and big tasks ---

function startOnly(tasks: Task[], id: string, now: number): Task[] {
  return mapWatches(endUndo(tasks), (w, limitMin) =>
    w.id === id ? watch.start(w, limitMin, now) : watch.stop(w, now),
  );
}

/** Start one chunk. Anything else is stopped and leaves the screen. */
export function startChunk(tasks: Task[], chunkId: string, now: number): Task[] {
  const canStart = tasks.some(
    (t) => t.finishedAt === null && t.chunks.some((c) => c.id === chunkId && c.doneAt === null),
  );
  return canStart ? startOnly(tasks, chunkId, now) : tasks;
}

/** Start a big task that has no chunks. */
export function startTask(tasks: Task[], taskId: string, now: number): Task[] {
  const canStart = tasks.some((t) => t.id === taskId && t.finishedAt === null && t.chunks.length === 0);
  return canStart ? startOnly(tasks, taskId, now) : tasks;
}

/** Pause a chunk or a big task. */
export function pause(tasks: Task[], id: string, now: number): Task[] {
  return mapWatches(tasks, (w) => (w.id === id ? watch.pause(w, now) : w));
}

/** The user answered "Still working on this?". */
export function stillWorking(tasks: Task[], now: number): Task[] {
  return mapWatches(tasks, (w, limitMin) => watch.stillWorking(w, limitMin, now));
}

/** Nobody answered in time. */
export function pauseForgotten(tasks: Task[], now: number): Task[] {
  return mapWatches(tasks, (w) => watch.pauseIfForgotten(w, now));
}

export function recoverAfterRestart(tasks: Task[], now: number): Task[] {
  return mapWatches(endUndo(tasks), (w, limitMin) => watch.recover(w, limitMin, now));
}

// --- Done and finished ---

function finish(task: Task, chunkId: string | null, now: number): Task {
  return {
    ...watch.stop(task, now),
    chunks: task.chunks.map((c) => watch.stop(c, now)),
    finishedAt: now,
    undo: { chunkId },
  };
}

/** Mark a chunk done. The final chunk, or the last one left, finishes the big task too. */
export function finishChunk(tasks: Task[], chunkId: string, now: number): Task[] {
  // Nothing to do, such as a double tap: leave everything alone, including the chance to undo.
  const open = tasks.some(
    (t) => t.finishedAt === null && t.chunks.some((c) => c.id === chunkId && c.doneAt === null),
  );
  if (!open) return tasks;
  return endUndo(tasks).map((t) => {
    if (!t.chunks.some((c) => c.id === chunkId)) return t;
    const task = {
      ...t,
      chunks: t.chunks.map((c) => (c.id === chunkId ? { ...watch.stop(c, now), doneAt: now } : c)),
    };
    const ends = t.finalChunkId === chunkId || task.chunks.every((c) => c.doneAt !== null);
    return ends ? finish(task, chunkId, now) : task;
  });
}

/** True when only the Finish button is left: no chunks, or all of them done. */
export function canFinish(task: Task): boolean {
  return task.finishedAt === null && task.chunks.every((c) => c.doneAt !== null);
}

export function finishTask(tasks: Task[], taskId: string, now: number): Task[] {
  if (!tasks.some((t) => t.id === taskId && canFinish(t))) return tasks;
  return endUndo(tasks).map((t) => (t.id === taskId ? finish(t, null, now) : t));
}

/** Works only while undo is still offered. Stopwatches stay stopped. */
export function undoFinish(tasks: Task[], taskId: string): Task[] {
  return tasks.map((t) => {
    if (t.id !== taskId || !t.undo) return t;
    const { chunkId } = t.undo;
    return {
      ...t,
      finishedAt: null,
      undo: undefined,
      chunks: t.chunks.map((c) => (c.id === chunkId ? { ...c, doneAt: null } : c)),
    };
  });
}

/** The chance to undo is over. */
export function endUndo(tasks: Task[]): Task[] {
  return tasks.map((t) => (t.undo ? { ...t, undo: undefined } : t));
}

export function reopenChunk(tasks: Task[], chunkId: string): Task[] {
  return updateChunk(tasks, chunkId, (c) => ({ ...c, doneAt: null }));
}

// --- What is on screen ---

export interface Current {
  task: Task;
  /** null when the big task itself is being timed. */
  chunk: Chunk | null;
  stopwatch: Stopwatch;
  limitMin: number | null;
}

function find(tasks: Task[], matches: (w: Stopwatch) => boolean): Current | null {
  for (const task of tasks) {
    if (task.finishedAt !== null) continue;
    if (matches(task)) return { task, chunk: null, stopwatch: task, limitMin: null };
    const chunk = task.chunks.find(matches);
    if (chunk) return { task, chunk, stopwatch: chunk, limitMin: chunk.timeLimitMin };
  }
  return null;
}

export function findRunning(tasks: Task[]): Current | null {
  return find(tasks, (w) => w.runningSince !== null);
}

/** What to keep on screen: the running chunk or big task, or the one that was paused. */
export function findCurrent(tasks: Task[]): Current | null {
  return findRunning(tasks) ?? find(tasks, (w) => w.paused === true);
}
