// Data model. Plain TypeScript: no extension or React code in src/core.

export interface Suggestion {
  id: string;
  title: string;
  estimateMin: number;
}

export interface Chunk {
  id: string;
  title: string;
  estimateMin: number;
  /** Time from finished stopwatch runs. The current run is added on top (see elapsedMs). */
  loggedMs: number;
  /** Timestamp of when the stopwatch was started, or null when it is stopped. */
  runningSince: number | null;
  /** Paused by the user, so it stays on screen. At most one chunk at a time. */
  paused?: boolean;
  doneAt: number | null;
}

export interface Task {
  id: string;
  title: string;
  /** True once the AI or the user has named a task made from selected text. */
  titleSettled?: boolean;
  createdAt: number;
  /** Assignment text: selected on a page, or pasted into the task. */
  details?: string;
  /** AI ideas the user hasn't picked from yet. */
  suggestions: Suggestion[];
  chunks: Chunk[];
}
