// Data model. Plain TypeScript: no extension or React code in src/core.

/** What a chunk, or a big task without chunks, saves about its time. See stopwatch.ts. */
export interface Stopwatch {
  /** Time from finished stopwatch runs. The current run is added on top (see elapsedMs). */
  loggedMs: number;
  /** Timestamp of when the stopwatch was started, or null when it is stopped. */
  runningSince: number | null;
  /** Paused, so it stays on screen. At most one at a time. */
  paused?: boolean;
  /** Only while running: ask "Still working on this?" when the time spent reaches this. */
  checkAtMs?: number;
  /** True if it was ever stopped because nobody answered that question. */
  forgotten?: boolean;
}

export interface Suggestion {
  id: string;
  title: string;
  timeLimitMin: number;
  /** The one that would finish the big task. */
  final?: boolean;
}

export interface Chunk extends Stopwatch {
  id: string;
  title: string;
  /** Minutes to beat, not a prediction. Fixed once the chunk is done. */
  timeLimitMin: number;
  doneAt: number | null;
  /** Suggested by the AI, so how it went can guide the size of new ones. */
  fromAi?: boolean;
}

/** A big task. Its own stopwatch only runs while it has no chunks. */
export interface Task extends Stopwatch {
  id: string;
  title: string;
  /** True once the AI or the user has named a task made from a description. */
  titleSettled?: boolean;
  createdAt: number;
  /** What the work involves, such as an assignment or a PRD: selected on a page, or pasted in. */
  details?: string;
  /** AI ideas the user hasn't picked from yet. */
  suggestions: Suggestion[];
  chunks: Chunk[];
  /** Doing this chunk finishes the big task. */
  finalChunkId?: string;
  /** The user chose not to say which chunk is final. */
  finalChunkSkipped?: boolean;
  /** Once set, the task is locked. */
  finishedAt: number | null;
  /** Present only while finishing can be undone. chunkId is the chunk that finished it, if any. */
  undo?: { chunkId: string | null };
}

/** What the AI sends back. */
export interface Plan {
  title: string;
  chunks: { title: string; final?: boolean; timeLimitMin?: number }[];
}
