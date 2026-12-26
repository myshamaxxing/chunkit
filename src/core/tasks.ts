// Every change to the task list is a function here: old list in, new list out.
import type { Chunk, Suggestion, Task } from './types';

export const MAX_ESTIMATE_MIN = 480;
export const DEFAULT_CHUNK_MIN = 30;

export function cleanEstimate(min: number): number {
  if (!Number.isFinite(min)) return 10;
  return Math.min(MAX_ESTIMATE_MIN, Math.max(1, Math.round(min)));
}

function newChunk(title: string, estimateMin: number): Chunk {
  return {
    id: crypto.randomUUID(),
    title,
    estimateMin: cleanEstimate(estimateMin),
    loggedMs: 0,
    runningSince: null,
    doneAt: null,
  };
}

export function newTask(title: string, now: number): Task {
  return { id: crypto.randomUUID(), title, createdAt: now, suggestions: [], chunks: [] };
}

/** A task made from selected text. Its opening words are the title until the AI names it. */
export function newTaskFromText(text: string, now: number): Task {
  const details = text.trim();
  const words = details.replace(/\s+/g, ' ');
  const title = words.length <= 60 ? words : `${words.slice(0, 60).replace(/\s+\S*$/, '').replace(/[.,;:]+$/, '')}…`;
  return { ...newTask(title, now), details };
}

function updateTask(tasks: Task[], taskId: string, change: (t: Task) => Task): Task[] {
  return tasks.map((t) => (t.id === taskId ? change(t) : t));
}

function mapChunks(tasks: Task[], change: (c: Chunk) => Chunk): Task[] {
  return tasks.map((t) => ({ ...t, chunks: t.chunks.map(change) }));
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

type Editable = Partial<Pick<Chunk, 'title' | 'estimateMin'>>;

export function editChunk(tasks: Task[], chunkId: string, change: Editable): Task[] {
  return mapChunks(tasks, (c) => (c.id === chunkId ? { ...c, ...change } : c));
}

export function editSuggestion(tasks: Task[], suggestionId: string, change: Editable): Task[] {
  return tasks.map((t) => ({
    ...t,
    suggestions: t.suggestions.map((s) => (s.id === suggestionId ? { ...s, ...change } : s)),
  }));
}

// --- Suggestions ---

/** Save the AI's ideas, each with the user's chosen length. A title the user wrote is never replaced. */
export function applyPlan(
  tasks: Task[],
  taskId: string,
  plan: { title: string; chunks: string[] },
  chunkMin: number,
): Task[] {
  const suggestions: Suggestion[] = plan.chunks.map((title) => ({
    id: crypto.randomUUID(),
    title,
    estimateMin: cleanEstimate(chunkMin),
  }));
  return updateTask(tasks, taskId, (t) =>
    t.details && !t.titleSettled && plan.title
      ? { ...t, suggestions, title: plan.title, titleSettled: true }
      : { ...t, suggestions },
  );
}

/** Turn the picked suggestions into chunks and drop the rest. */
export function acceptSuggestions(tasks: Task[], taskId: string, picked: Suggestion[]): Task[] {
  return updateTask(tasks, taskId, (t) => ({
    ...t,
    suggestions: [],
    chunks: [...t.chunks, ...picked.map((s) => newChunk(s.title, s.estimateMin))],
  }));
}

export function addChunk(tasks: Task[], taskId: string, title: string, estimateMin: number): Task[] {
  return updateTask(tasks, taskId, (t) => ({
    ...t,
    chunks: [...t.chunks, newChunk(title, estimateMin)],
  }));
}

export function deleteChunk(tasks: Task[], chunkId: string): Task[] {
  return tasks.map((t) => ({ ...t, chunks: t.chunks.filter((c) => c.id !== chunkId) }));
}

// --- Stopwatch ---

export function elapsedMs(chunk: Chunk, now: number): number {
  const currentRun = chunk.runningSince === null ? 0 : Math.max(0, now - chunk.runningSince);
  return chunk.loggedMs + currentRun;
}

function stop(chunk: Chunk, now: number): Chunk {
  if (chunk.runningSince === null) return chunk;
  return { ...chunk, loggedMs: elapsedMs(chunk, now), runningSince: null };
}

/** Start one chunk. Anything else is stopped and leaves the screen: one thing at a time. */
export function startChunk(tasks: Task[], chunkId: string, now: number): Task[] {
  return mapChunks(tasks, (c) => {
    if (c.id !== chunkId) return { ...stop(c, now), paused: false };
    if (c.runningSince !== null) return c;
    return { ...c, runningSince: now, paused: false, doneAt: null };
  });
}

export function pauseChunk(tasks: Task[], chunkId: string, now: number): Task[] {
  return mapChunks(tasks, (c) => (c.id === chunkId ? { ...stop(c, now), paused: true } : c));
}

export function finishChunk(tasks: Task[], chunkId: string, now: number): Task[] {
  return mapChunks(tasks, (c) => (c.id === chunkId ? { ...stop(c, now), paused: false, doneAt: now } : c));
}

export function reopenChunk(tasks: Task[], chunkId: string): Task[] {
  return mapChunks(tasks, (c) => (c.id === chunkId ? { ...c, doneAt: null } : c));
}

/**
 * The browser was closed with a stopwatch on, so we can't know when work really
 * stopped. Pause it and count that run only up to the estimate.
 */
export function recoverAfterRestart(tasks: Task[], now: number): Task[] {
  return mapChunks(tasks, (c) => {
    if (c.runningSince === null) return c;
    const cap = Math.max(c.loggedMs, c.estimateMin * 60_000);
    return { ...c, loggedMs: Math.min(elapsedMs(c, now), cap), runningSince: null, paused: true };
  });
}

function findChunk(tasks: Task[], matches: (c: Chunk) => boolean) {
  for (const task of tasks) {
    const chunk = task.chunks.find(matches);
    if (chunk) return { task, chunk };
  }
  return null;
}

export function findRunning(tasks: Task[]) {
  return findChunk(tasks, (c) => c.runningSince !== null);
}

/** The chunk to keep on screen: the running one, or the one the user paused. */
export function findCurrent(tasks: Task[]) {
  return findRunning(tasks) ?? findChunk(tasks, (c) => c.paused === true);
}
