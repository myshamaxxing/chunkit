// Data model. Plain TypeScript: no extension or React code in src/core.

/** What a chunk, or a task without chunks, saves about its time. See stopwatch.ts. */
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

/** What the user, or the AI, has marked a chunk as. */
export interface ChunkTags {
  /** 80/20: one of the few that matter most. */
  starred?: boolean;
}

export type Priority = 'both' | 'important' | 'urgent' | 'neither';
export type TodaySize = 'big' | 'medium' | 'small';

/** The same for a task. Each belongs to a lens (see lenses.ts) and stays when that is switched off. */
export interface TaskTags extends ChunkTags {
  priority?: Priority;
  /** Only counts on that day. */
  today?: { day: string; size: TodaySize };
}

export interface Suggestion {
  id: string;
  title: string;
}

export interface Chunk extends Stopwatch, ChunkTags {
  id: string;
  title: string;
  doneAt: number | null;
}

/** A task. Its own stopwatch only runs while it has no chunks, and keeps the time of replaced ones. */
export interface Task extends Stopwatch, TaskTags {
  id: string;
  title: string;
  /** True once the AI or the user has named a task made from a description. */
  titleSettled?: boolean;
  createdAt: number;
  /** What the work involves, such as an assignment or a PRD: selected on a page, or pasted in. */
  details?: string;
  /** AI ideas the user hasn't picked from yet. */
  suggestions: Suggestion[];
  /** The chunks those ideas would replace, by id, when they came from "Chunk more". */
  replacing?: string[];
  chunks: Chunk[];
  /** Once set, the task is locked. */
  finishedAt: number | null;
  /** Present only while finishing can be undone. chunkId is the chunk that finished it, if any. */
  undo?: { chunkId: string | null };
}

/** What the AI sends back. */
export interface Plan {
  title: string;
  chunks: string[];
}

/** A possible task found in imported text. */
export interface FoundTask {
  id: string;
  title: string;
  /** The part of the text about this task. */
  details?: string;
  /** The title is only the opening words, so the AI may still replace it. */
  provisional?: boolean;
}

/** Imported text waiting for the user to pick its tasks. */
export interface Import {
  id: string;
  text: string;
  /** null until the text has been looked through. */
  found: FoundTask[] | null;
}
