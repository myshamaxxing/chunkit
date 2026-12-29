// The stopwatch rules, shared by chunks and by big tasks without chunks.
// Nothing here ticks: everything is worked out from saved times and `now`.
import type { Stopwatch } from './types';

const MINUTE = 60_000;
/** How long "Still working on this?" waits for an answer. */
const ANSWER_MS = 10 * MINUTE;
/** How long something without a time limit runs before we ask. */
export const NO_LIMIT_CHECK_MS = 120 * MINUTE;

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

function nextCheck(spentMs: number, limitMin: number | null): number {
  if (limitMin === null) return spentMs + NO_LIMIT_CHECK_MS;
  const limit = limitMin * MINUTE;
  return spentMs < 2 * limit ? 2 * limit : spentMs + limit;
}

export function start<T extends Stopwatch>(w: T, limitMin: number | null, now: number): T {
  if (w.runningSince !== null) return w;
  return { ...w, runningSince: now, paused: false, checkAtMs: nextCheck(w.loggedMs, limitMin) };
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
export function stillWorking<T extends Stopwatch>(w: T, limitMin: number | null, now: number): T {
  if (!isCheckWaiting(w, now)) return pauseIfForgotten(w, now);
  const wait = limitMin === null ? NO_LIMIT_CHECK_MS : limitMin * MINUTE;
  return { ...w, checkAtMs: elapsedMs(w, now) + wait };
}

/** The time limit changed, so the next question moves too. */
export function moveCheck<T extends Stopwatch>(w: T, limitMin: number, now: number): T {
  if (w.runningSince === null || isForgotten(w, now)) return w;
  return { ...w, checkAtMs: nextCheck(elapsedMs(w, now), limitMin) };
}

/**
 * The browser was closed with the stopwatch on, so we can't know when work really
 * stopped. Pause it, and count that run only up to the time limit, or 120 minutes without one.
 */
export function recover<T extends Stopwatch>(w: T, limitMin: number | null, now: number): T {
  if (w.runningSince === null) return w;
  const cap =
    limitMin === null ? w.loggedMs + NO_LIMIT_CHECK_MS : Math.max(w.loggedMs, limitMin * MINUTE);
  const paused = pause(w, now);
  return { ...paused, loggedMs: Math.min(paused.loggedMs, cap) };
}

/** When the background worker needs to wake up for a running stopwatch. */
export function wakeTimes(w: Stopwatch, limitMin: number | null) {
  if (w.runningSince === null) return null;
  const at = (spentMs: number) => w.runningSince! + spentMs - w.loggedMs;
  return {
    timeUp: limitMin === null ? null : at(limitMin * MINUTE),
    check: w.checkAtMs === undefined ? null : at(w.checkAtMs),
    pause: w.checkAtMs === undefined ? null : at(deadlineMs(w)),
  };
}
