// The log: how far along each big task is, and how long it has taken.
import { chunksInOrder } from './tasks';
import { elapsedMs } from './stopwatch';
import type { Task } from './types';

export interface LogRow {
  taskId: string;
  title: string;
  status: 'Not started' | 'In progress' | 'Finished';
  percent: number;
  doneCount: number;
  totalMs: number;
  /** Time spent on the big task itself, before it had chunks. */
  ownMs: number;
  chunks: { id: string; title: string; spentMs: number; state: 'done' | 'skipped' | 'not done' }[];
}

/** The big task's own time plus all its chunks' time, skipped ones included. */
export function totalMs(task: Task, now: number): number {
  return task.chunks.reduce((sum, c) => sum + elapsedMs(c, now), elapsedMs(task, now));
}

/** One row per big task. Finished ones go last, most recently finished first. */
export function buildLog(tasks: Task[], now: number): LogRow[] {
  const active = tasks.filter((t) => t.finishedAt === null);
  const finished = tasks
    .filter((t) => t.finishedAt !== null)
    .sort((a, b) => b.finishedAt! - a.finishedAt!);
  return [...active, ...finished].map((t) => logRow(t, now));
}

function logRow(t: Task, now: number): LogRow {
  const isFinished = t.finishedAt !== null;
  const doneCount = t.chunks.filter((c) => c.doneAt !== null).length;
  const total = totalMs(t, now);
  const running = [t, ...t.chunks].some((w) => w.runningSince !== null);
  const share = t.chunks.length === 0 ? 0 : Math.floor((doneCount * 100) / t.chunks.length);
  return {
    taskId: t.id,
    title: t.title,
    status: isFinished ? 'Finished' : total > 0 || doneCount > 0 || running ? 'In progress' : 'Not started',
    percent: isFinished ? 100 : share,
    doneCount,
    totalMs: total,
    ownMs: elapsedMs(t, now),
    chunks: chunksInOrder(t).map((c) => ({
      id: c.id,
      title: c.title,
      spentMs: elapsedMs(c, now),
      state: c.doneAt !== null ? 'done' : isFinished ? 'skipped' : 'not done',
    })),
  };
}

/** 65000 -> "1:05", 3665000 -> "1:01:05" */
export function formatClock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}
