// Upgrades tasks saved by older versions of the app.
import { moveCheck } from './stopwatch';
import type { Chunk, Suggestion, Task } from './types';

type Old<T> = Omit<T, 'timeLimitMin'> & { timeLimitMin?: number; estimateMin?: number };
type OldTask = Omit<Task, 'suggestions' | 'chunks'> & { suggestions: Old<Suggestion>[]; chunks: Old<Chunk>[] };

function renameEstimate<T>({ estimateMin, ...rest }: Old<T>): T {
  return (estimateMin === undefined ? rest : { ...rest, timeLimitMin: estimateMin }) as T;
}

/**
 * Version 2: "estimateMin" became "timeLimitMin", and big tasks got a stopwatch and an ending.
 * Nothing is finished automatically. Safe to run on tasks already upgraded.
 */
export function upgradeToV2(saved: unknown, now: number): Task[] {
  return (saved as OldTask[]).map((t) => ({
    ...t,
    loggedMs: t.loggedMs ?? 0,
    runningSince: t.runningSince ?? null,
    finishedAt: t.finishedAt ?? null,
    suggestions: t.suggestions.map((s) => renameEstimate<Suggestion>(s)),
    chunks: t.chunks.map((old) => {
      const c = renameEstimate<Chunk>(old);
      return c.checkAtMs === undefined ? moveCheck(c, c.timeLimitMin, now) : c;
    }),
  }));
}
