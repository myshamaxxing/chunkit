// Every change to the task list is a function here: old list in, new list out.
import * as watch from './stopwatch';
import { withoutBoring } from './boring';
import type { Kind } from './kinds';
import { hasSlot } from './lenses';
import type { AiTags, Chunk, ChunkTags, Plan, Stopwatch, Suggestion, Task, TaskTags, TodaySize } from './types';

function newChunk(title: string, { kind, quick }: AiTags = {}): Chunk {
  return {
    id: crypto.randomUUID(),
    title,
    loggedMs: 0,
    runningSince: null,
    doneAt: null,
    ...(kind && { kind }),
    ...(quick && { quick }),
  };
}

export function newTask(title: string, now: number): Task {
  return {
    id: crypto.randomUUID(), title, createdAt: now, suggestions: [], chunks: [],
    loggedMs: 0, runningSince: null, finishedAt: null,
  };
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

/** Applies a change to every stopwatch: each unfinished task's own, and its chunks'. */
function mapWatches(
  tasks: Task[],
  change: <T extends Stopwatch & { id: string }>(w: T) => T,
): Task[] {
  return tasks.map((t) =>
    t.finishedAt !== null
      ? t
      : { ...change(t), chunks: t.chunks.map((c) => change(c)) },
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

export function renameChunk(tasks: Task[], chunkId: string, title: string): Task[] {
  return updateChunk(tasks, chunkId, (c) => ({ ...c, title }));
}

export function renameSuggestion(tasks: Task[], suggestionId: string, title: string): Task[] {
  return tasks.map((t) =>
    t.finishedAt !== null
      ? t
      : { ...t, suggestions: t.suggestions.map((s) => (s.id === suggestionId ? { ...s, title } : s)) },
  );
}

// --- Tags used by the lenses ---

export function tagTask(tasks: Task[], taskId: string, tags: TaskTags): Task[] {
  return updateTask(tasks, taskId, (t) => ({ ...t, ...tags }));
}

export function tagChunk(tasks: Task[], chunkId: string, tags: ChunkTags): Task[] {
  return updateChunk(tasks, chunkId, (c) => ({ ...c, ...tags }));
}

/** Changes a task or a chunk, whichever has this id. */
function updateItem(
  tasks: Task[], id: string, change: <T extends ChunkTags & { title: string }>(item: T) => T,
): Task[] {
  return updateChunk(updateTask(tasks, id, change), id, change);
}

export function tagItem(tasks: Task[], id: string, tags: ChunkTags): Task[] {
  return updateItem(tasks, id, (item) => ({ ...item, ...tags }));
}

export function setBoring(tasks: Task[], id: string, boring: boolean): Task[] {
  return updateItem(tasks, id, (item) => (boring ? { ...item, boring } : withoutBoring(item)));
}

/** Shows the mission instead of the title, which is kept. Asking again keeps the first one. */
export function setQuest(tasks: Task[], id: string, mission: string): Task[] {
  const named = updateTask(tasks, id, (t) => ({ ...t, titleSettled: true }));
  return updateItem(named, id, (item) => ({
    ...item, title: mission, plainTitle: item.plainTitle ?? item.title,
  }));
}

export function endQuest(tasks: Task[], id: string): Task[] {
  return updateItem(tasks, id, (item) => ({
    ...item, title: item.plainTitle ?? item.title, plainTitle: undefined,
  }));
}

/** null takes it off today. A size with no slot left changes nothing. */
export function planToday(tasks: Task[], taskId: string, size: TodaySize | null, day: string): Task[] {
  if (size !== null && !hasSlot(tasks, size, day)) return tasks;
  return tagTask(tasks, taskId, { today: size === null ? undefined : { day, size } });
}

/** Stars these and takes the star off the others that were asked about. Works on tasks and chunks. */
export function setStars(tasks: Task[], askedIds: string[], starredIds: string[]): Task[] {
  const mark = <T extends { id: string; starred?: boolean }>(x: T): T =>
    askedIds.includes(x.id) ? { ...x, starred: starredIds.includes(x.id) } : x;
  return tasks.map((t) => (t.finishedAt !== null ? t : { ...mark(t), chunks: t.chunks.map(mark) }));
}

/** Gives tasks the kind the AI found, unless they got one in the meantime. */
export function setKinds(tasks: Task[], kinds: Record<string, Kind>): Task[] {
  return tasks.map((t) =>
    t.finishedAt === null && !t.kind && kinds[t.id] ? { ...t, kind: kinds[t.id] } : t,
  );
}

// --- Suggestions ---

/**
 * Save the AI's ideas. `replacing` has the chunks they break down further, if any: those stay
 * until the user accepts. A title the user wrote is never replaced.
 */
export function applyPlan(tasks: Task[], taskId: string, plan: Plan, replacing?: string[]): Task[] {
  return updateTask(tasks, taskId, (t) => {
    const suggestions: Suggestion[] = plan.chunks.map((c) => ({ id: crypto.randomUUID(), ...c }));
    const named = t.details && !t.titleSettled && plan.title;
    return { ...t, suggestions, replacing, ...(named && { title: named, titleSettled: true }) };
  });
}

/** The first chunks stop the task's own stopwatch. The time on it is kept. */
function withChunks(task: Task, added: Chunk[], now: number): Task {
  if (added.length === 0) return task;
  return { ...watch.stop(task, now), chunks: [...task.chunks, ...added] };
}

/**
 * Puts new chunks where the old ones were. Chunks done in the meantime are left alone, and time
 * spent on the ones that go is kept on the task itself.
 */
function replaceChunks(task: Task, oldIds: string[], added: Chunk[], now: number): Task {
  const goes = (c: Chunk) => c.doneAt === null && oldIds.includes(c.id);
  const first = task.chunks.findIndex(goes);
  if (added.length === 0 || first === -1) return withChunks(task, added, now);
  const spent = task.chunks.filter(goes).reduce((sum, c) => sum + watch.elapsedMs(c, now), 0);
  const stopped = watch.stop(task, now);
  return {
    ...stopped,
    loggedMs: stopped.loggedMs + spent,
    chunks: [...task.chunks.slice(0, first), ...added, ...task.chunks.slice(first).filter((c) => !goes(c))],
  };
}

/** Turn the picked suggestions into chunks and drop the rest. Picking none changes no chunks. */
export function acceptSuggestions(tasks: Task[], taskId: string, picked: Suggestion[], now: number): Task[] {
  return updateTask(tasks, taskId, (t) => {
    const chunks = picked.map((s) => newChunk(s.title, s));
    return { ...replaceChunks(t, t.replacing ?? [], chunks, now), suggestions: [], replacing: undefined };
  });
}

export function addChunk(tasks: Task[], taskId: string, title: string, now: number): Task[] {
  return updateTask(tasks, taskId, (t) => withChunks(t, [newChunk(title)], now));
}

export function deleteChunk(tasks: Task[], chunkId: string): Task[] {
  return tasks.map((t) =>
    t.finishedAt !== null ? t : { ...t, chunks: t.chunks.filter((c) => c.id !== chunkId) },
  );
}

// --- Stopwatch: one thing at a time, across chunks and tasks ---

function startOnly(tasks: Task[], id: string, now: number): Task[] {
  return mapWatches(endUndo(tasks), (w) =>
    w.id === id ? watch.start(w, now) : watch.stop(w, now),
  );
}

/** Start one chunk. Anything else is stopped and leaves the screen. */
export function startChunk(tasks: Task[], chunkId: string, now: number): Task[] {
  const canStart = tasks.some(
    (t) => t.finishedAt === null && t.chunks.some((c) => c.id === chunkId && c.doneAt === null),
  );
  return canStart ? startOnly(tasks, chunkId, now) : tasks;
}

/** Start a task that has no chunks. */
export function startTask(tasks: Task[], taskId: string, now: number): Task[] {
  const canStart = tasks.some((t) => t.id === taskId && t.finishedAt === null && t.chunks.length === 0);
  return canStart ? startOnly(tasks, taskId, now) : tasks;
}

/** Pause a chunk or a task. */
export function pause(tasks: Task[], id: string, now: number): Task[] {
  return mapWatches(tasks, (w) => (w.id === id ? watch.pause(w, now) : w));
}

/** The user answered "Still working on this?". */
export function stillWorking(tasks: Task[], now: number): Task[] {
  return mapWatches(tasks, (w) => watch.stillWorking(w, now));
}

/** Nobody answered in time. */
export function pauseForgotten(tasks: Task[], now: number): Task[] {
  return mapWatches(tasks, (w) => watch.pauseIfForgotten(w, now));
}

export function recoverAfterRestart(tasks: Task[], now: number): Task[] {
  return mapWatches(endUndo(tasks), (w) => watch.recover(w, now));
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

/** Mark a chunk done. The last one left finishes the task too. */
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
    const ends = task.chunks.every((c) => c.doneAt !== null);
    return ends ? finish(task, chunkId, now) : task;
  });
}

/** The chunks that finishing the task now would skip. */
export function unfinishedChunks(task: Pick<Task, 'chunks'>): Chunk[] {
  return task.chunks.filter((c) => c.doneAt === null);
}

/** Mark a whole task done, at any time. Chunks that weren't done count as skipped. */
export function finishTask(tasks: Task[], taskId: string, now: number): Task[] {
  if (!tasks.some((t) => t.id === taskId && t.finishedAt === null)) return tasks;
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
  /** null when the task itself is being timed. */
  chunk: Chunk | null;
  stopwatch: Stopwatch;
}

function find(tasks: Task[], matches: (w: Stopwatch) => boolean): Current | null {
  for (const task of tasks) {
    if (task.finishedAt !== null) continue;
    if (matches(task)) return { task, chunk: null, stopwatch: task };
    const chunk = task.chunks.find(matches);
    if (chunk) return { task, chunk, stopwatch: chunk };
  }
  return null;
}

export function findRunning(tasks: Task[]): Current | null {
  return find(tasks, (w) => w.runningSince !== null);
}

/** What to keep on screen: the running chunk or task, or the one that was paused. */
export function findCurrent(tasks: Task[]): Current | null {
  return findRunning(tasks) ?? find(tasks, (w) => w.paused === true);
}
