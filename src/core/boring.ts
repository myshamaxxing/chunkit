// The boring flag, and the remedies the user can pick from. None is ever applied by itself.
import type { Kind } from './kinds';
import type { Chunk, ChunkTags, Stopwatch, Task } from './types';

export type RemedyId = 'quest' | 'speedrun' | 'pair' | 'shrink';

export const REMEDIES: { id: RemedyId; name: string; needsAi: boolean }[] = [
  { id: 'quest', name: '⚔️ Quest mode', needsAi: true },
  { id: 'speedrun', name: '🏁 Speedrun', needsAi: false },
  { id: 'pair', name: '🎧 Pair it', needsAi: false },
  { id: 'shrink', name: '🤏 Shrink it', needsAi: true },
];

export const PAIRINGS = ['Music', 'A snack', 'A nice drink', 'A cosy spot', 'A friend nearby'];

/** How often each remedy was picked. */
export type RemedyCounts = Partial<Record<RemedyId, number>>;

/** The user's favourite first. Ties keep the usual order. */
export function orderRemedies(counts: RemedyCounts) {
  return [...REMEDIES].sort((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0));
}

/** The title as it was before Quest mode, which is clearer for the AI. */
export function plainTitle(item: { title: string; plainTitle?: string }): string {
  return item.plainTitle ?? item.title;
}

/** Fields to save when the flag comes off: every remedy goes with it. */
export function withoutBoring<T extends ChunkTags & { title: string }>(item: T): T {
  return {
    ...item,
    title: plainTitle(item),
    plainTitle: undefined, boring: undefined, toBeatMs: undefined, pairedWith: undefined,
  };
}

/** A chunk without a kind of its own is the same kind of work as its task. */
export function kindOf(task: Task, chunk?: Chunk): Kind | undefined {
  return chunk?.kind ?? task.kind;
}

/**
 * How long the user's latest work of this kind took, for a speedrun. Chunks are compared with
 * chunks, and whole tasks with whole tasks. Forgotten stopwatches don't count.
 */
export function lastTimeMs(tasks: Task[], kind: Kind, what: 'chunk' | 'task'): number | null {
  const past: (Stopwatch & { endedAt: number | null })[] =
    what === 'chunk'
      ? tasks.flatMap((t) =>
          t.chunks.filter((c) => kindOf(t, c) === kind).map((c) => ({ ...c, endedAt: c.doneAt })),
        )
      : tasks
          .filter((t) => t.kind === kind && t.chunks.length === 0)
          .map((t) => ({ ...t, endedAt: t.finishedAt }));
  const timed = past.filter((p) => p.endedAt !== null && p.loggedMs > 0 && !p.forgotten);
  return timed.sort((a, b) => b.endedAt! - a.endedAt!)[0]?.loggedMs ?? null;
}
