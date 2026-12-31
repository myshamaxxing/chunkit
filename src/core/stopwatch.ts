// The stopwatch rules, shared by chunks and by tasks without chunks.
// Nothing here ticks: everything is worked out from saved times and `now`.
import type { Stopwatch } from './types';

const MINUTE = 60_000;
/** How long "Still working on this?" waits for an answer. */
const ANSWER_MS = 10 * MINUTE;
/** How much more work there is before we ask. Only to notice a forgotten stopwatch, not a target. */
const CHECK_MS = 60 * MINUTE;

/** Time spent at which an unanswered question pauses the stopwatch. */
function deadlineMs(w: Stopwatch): number {
  return w.checkAtMs === undefined ? Infinity : w.checkAtMs + ANSWER_MS;
}

/** Time spent. Never counts past an unanswered "Still working on this?", even if the pause runs late. */
export function elapsedMs(w: Stopwatch, now: number): number {
  if (w.runningSince === null) return w.loggedMs;
  const total = w.loggedMs + Math.max(0, now - w.runningSince);
  return Math.max(w.loggedMs, Math.min(total, deadlineMs(w)));
}

/** Time since it was last started. */
export function currentRunMs(w: Stopwatch, now: number): number {
  return elapsedMs(w, now) - w.loggedMs;
}

function isForgotten(w: Stopwatch, now: number): boolean {
  return w.runningSince !== null && elapsedMs(w, now) >= deadlineMs(w);
}

/** True while "Still working on this?" is waiting for an answer. */
export function isCheckWaiting(w: Stopwatch, now: number): boolean {
  return (
    w.runningSince !== null && w.checkAtMs !== undefined &&
    elapsedMs(w, now) >= w.checkAtMs && !isForgotten(w, now)
  );
}

export function start<T extends Stopwatch>(w: T, now: number): T {
  if (w.runningSince !== null) return w;
  return { ...w, runningSince: now, paused: false, checkAtMs: w.loggedMs + CHECK_MS };
}

/** Stops it and takes it off screen. */
export function stop<T extends Stopwatch>(w: T, now: number): T {
  if (w.runningSince === null) return { ...w, paused: false };
  return {
    ...w,
    loggedMs: elapsedMs(w, now),
    runningSince: null,
    paused: false,
    checkAtMs: undefined,
    forgotten: w.forgotten || isForgotten(w, now) || undefined,
  };
}

/** Stops it but keeps it on screen. */
export function pause<T extends Stopwatch>(w: T, now: number): T {
  return w.runningSince === null ? w : { ...stop(w, now), paused: true };
}

export function pauseIfForgotten<T extends Stopwatch>(w: T, now: number): T {
  return isForgotten(w, now) ? pause(w, now) : w;
}

/** The answer to "Still working on this?". Too late, and it is paused instead. */
export function stillWorking<T extends Stopwatch>(w: T, now: number): T {
  if (!isCheckWaiting(w, now)) return pauseIfForgotten(w, now);
  return askLater(w, now);
}

/** Puts the next question a full wait from now. */
export function askLater<T extends Stopwatch>(w: T, now: number): T {
  return w.runningSince === null ? w : { ...w, checkAtMs: elapsedMs(w, now) + CHECK_MS };
}

/**
 * The browser was closed with the stopwatch on, so we can't know when work really
 * stopped. Pause it, and count at most 60 minutes of that run.
 */
export function recover<T extends Stopwatch>(w: T, now: number): T {
  if (w.runningSince === null) return w;
  const paused = pause(w, now);
  return { ...paused, loggedMs: Math.min(paused.loggedMs, w.loggedMs + CHECK_MS) };
}

/** When the background worker needs to wake up for a running stopwatch. */
export function wakeTimes(w: Stopwatch) {
  if (w.runningSince === null || w.checkAtMs === undefined) return null;
  const at = (spentMs: number) => w.runningSince! + spentMs - w.loggedMs;
  return { check: at(w.checkAtMs), pause: at(deadlineMs(w)) };
}
