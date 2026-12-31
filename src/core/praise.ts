// The short message after something is done. It says how long it took, and never judges it.
import type { Task } from './types';

const MINUTE = 60_000;

export function doneMessage(spentMs: number): string {
  if (spentMs === 0) return 'Done!';
  return spentMs < MINUTE ? 'Done in under a minute!' : `Done! ${Math.round(spentMs / MINUTE)} min.`;
}

/** By the user's own calendar day. */
export function chunksDoneToday(tasks: Task[], now: number): number {
  const today = new Date(now).toDateString();
  return tasks
    .flatMap((t) => t.chunks)
    .filter((c) => c.doneAt !== null && new Date(c.doneAt).toDateString() === today).length;
}
