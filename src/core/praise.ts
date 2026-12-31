// The short message after something is done. It says how long it took, and only mentions
// an earlier time if the user chose a speedrun and was faster.
import type { Task } from './types';

const MINUTE = 60_000;

export function doneMessage(spentMs: number, toBeatMs?: number): string {
  if (spentMs === 0) return 'Done!';
  const done = spentMs < MINUTE ? 'Done in under a minute!' : `Done! ${Math.round(spentMs / MINUTE)} min.`;
  return toBeatMs && spentMs < toBeatMs ? `${done} Faster than last time!` : done;
}

/** By the user's own calendar day. */
export function chunksDoneToday(tasks: Task[], now: number): number {
  const today = new Date(now).toDateString();
  return tasks
    .flatMap((t) => t.chunks)
    .filter((c) => c.doneAt !== null && new Date(c.doneAt).toDateString() === today).length;
}
