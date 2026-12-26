// Estimated vs. actual time.
import type { Task } from './types';

export interface LogEntry {
  chunkId: string;
  taskTitle: string;
  chunkTitle: string;
  estimateMs: number;
  actualMs: number;
  doneAt: number;
}

/** Finished chunks, newest first. Chunks ticked off without using the stopwatch are left out. */
export function buildLog(tasks: Task[]): LogEntry[] {
  return tasks
    .flatMap((t) =>
      t.chunks.flatMap((c) =>
        c.doneAt === null || c.loggedMs === 0
          ? []
          : [{
              chunkId: c.id,
              taskTitle: t.title,
              chunkTitle: c.title,
              estimateMs: c.estimateMin * 60_000,
              actualMs: c.loggedMs,
              doneAt: c.doneAt,
            }],
      ),
    )
    .sort((a, b) => b.doneAt - a.doneAt);
}

/** Total actual ÷ total estimated. 1.5 means things take 50% longer than guessed. */
export function timeRatio(log: LogEntry[]): number | null {
  const estimated = log.reduce((sum, e) => sum + e.estimateMs, 0);
  if (estimated === 0) return null;
  return log.reduce((sum, e) => sum + e.actualMs, 0) / estimated;
}

/** 65000 -> "1:05", 3665000 -> "1:01:05" */
export function formatClock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}
