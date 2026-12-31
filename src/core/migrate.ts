// Upgrades tasks saved by older versions of the app.
import { askLater } from './stopwatch';
import type { Chunk, Suggestion, Task } from './types';

/** Fields that older versions saved and this one doesn't use. */
type Old<T> = T & { timeLimitMin?: number; estimateMin?: number; fromAi?: boolean };
type OldTask = Omit<Task, 'suggestions' | 'chunks'> & { suggestions: Old<Suggestion>[]; chunks: Old<Chunk>[] };

function withoutLimit<T>({ timeLimitMin, estimateMin, fromAi, ...rest }: Old<T>): T {
  return rest as T;
}

/**
 * Version 3: chunks no longer have a time limit. It also covers tasks from version 1, which had
 * no stopwatch or ending of their own. Nothing is finished automatically. Safe to run twice.
 */
export function upgradeToV3(saved: unknown, now: number): Task[] {
  return (saved as OldTask[]).map((t) => ({
    ...t,
    loggedMs: t.loggedMs ?? 0,
    runningSince: t.runningSince ?? null,
    finishedAt: t.finishedAt ?? null,
    suggestions: t.suggestions.map((s) => withoutLimit<Suggestion>(s)),
    chunks: t.chunks.map((old) => {
      const c = withoutLimit<Chunk>(old);
      return c.checkAtMs === undefined ? askLater(c, now) : c;
    }),
  }));
}
