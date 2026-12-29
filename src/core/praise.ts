// The short message after something is done. Going over is never called losing.
import type { Task } from './types';

const MINUTE = 60_000;

export function doneMessage(spentMs: number, limitMin: number | null): string {
  if (spentMs === 0) return 'Done!';
  const minutes = Math.ceil(spentMs / MINUTE);
  if (limitMin === null || spentMs > limitMin * MINUTE) return `Done! ${minutes} min.`;

  const time = spentMs < MINUTE ? 'under a minute' : `${minutes} min`;
  const beatenBy = Math.floor((limitMin * MINUTE - spentMs) / MINUTE);
  return `Done in ${time}. ${beatenBy < 1 ? 'You beat it!' : `You beat it by ${beatenBy}!`}`;
}

/** By the user's own calendar day. */
export function chunksDoneToday(tasks: Task[], now: number): number {
  const today = new Date(now).toDateString();
  return tasks
    .flatMap((t) => t.chunks)
    .filter((c) => c.doneAt !== null && new Date(c.doneAt).toDateString() === today).length;
}
