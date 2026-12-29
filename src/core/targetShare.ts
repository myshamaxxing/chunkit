// How much of its time limit a new chunk should take. It starts very easy to beat and
// follows how the user's past chunks went.
import type { Task } from './types';

const START = 50;
const STEP = 10;
const MIN = 30;
const MAX = 80;
const REVIEW_EVERY = 5;

/** A percentage. Worked out from saved tasks each time, so it is never saved itself. */
export function targetShare(tasks: Task[]): number {
  const beaten = tasks
    .flatMap((t) => t.chunks)
    .filter((c) => c.fromAi && c.doneAt !== null && c.loggedMs > 0 && !c.forgotten)
    .sort((a, b) => a.doneAt! - b.doneAt!)
    .map((c) => c.loggedMs <= c.timeLimitMin * 60_000);

  let share = START;
  for (let i = REVIEW_EVERY; i <= beaten.length; i += REVIEW_EVERY) {
    const wins = beaten.slice(i - REVIEW_EVERY, i).filter(Boolean).length;
    share = Math.min(MAX, Math.max(MIN, share + (wins >= 4 ? STEP : -STEP)));
  }
  return share;
}
