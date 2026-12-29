import { describe, expect, test } from 'vitest';
import { elapsedMs, isCheckWaiting, wakeTimes } from './stopwatch';
import {
  addChunk, editChunk, findRunning, finishChunk, newTask, pause, pauseForgotten, startChunk,
  startTask, stillWorking,
} from './tasks';
import type { Task } from './types';

const MINUTE = 60_000;
const task = newTask('Essay', 0);
const chunked = addChunk([task], task.id, 'Outline', 10, 0);
const chunkId = chunked[0]!.chunks[0]!.id;
const outline = (tasks: Task[]) => tasks[0]!.chunks[0]!;

describe('"Still working on this?"', () => {
  test('is asked at twice the time limit, and again after another full limit', () => {
    let tasks = startChunk(chunked, chunkId, 0);
    expect(isCheckWaiting(outline(tasks), 19 * MINUTE)).toBe(false);
    expect(isCheckWaiting(outline(tasks), 20 * MINUTE)).toBe(true);

    tasks = stillWorking(tasks, 22 * MINUTE);
    expect(isCheckWaiting(outline(tasks), 31 * MINUTE)).toBe(false);
    expect(isCheckWaiting(outline(tasks), 32 * MINUTE)).toBe(true);
  });

  test('is asked after 120 minutes for a big task without chunks, and again after 120 more', () => {
    let tasks = startTask([task], task.id, 0);
    expect(isCheckWaiting(tasks[0]!, 119 * MINUTE)).toBe(false);
    expect(isCheckWaiting(tasks[0]!, 120 * MINUTE)).toBe(true);
    tasks = stillWorking(tasks, 121 * MINUTE);
    expect(isCheckWaiting(tasks[0]!, 240 * MINUTE)).toBe(false);
    expect(isCheckWaiting(tasks[0]!, 241 * MINUTE)).toBe(true);
  });

  test('waits another full limit when resuming a chunk already past it', () => {
    let tasks = pause(startChunk(chunked, chunkId, 0), chunkId, 25 * MINUTE);
    tasks = startChunk(tasks, chunkId, 100 * MINUTE);
    expect(isCheckWaiting(outline(tasks), 109 * MINUTE)).toBe(false);
    expect(isCheckWaiting(outline(tasks), 110 * MINUTE)).toBe(true);
  });

  test('moves when the time limit is changed while running', () => {
    const tasks = editChunk(startChunk(chunked, chunkId, 0), chunkId, { timeLimitMin: 30 }, 5 * MINUTE);
    expect(isCheckWaiting(outline(tasks), 59 * MINUTE)).toBe(false);
    expect(isCheckWaiting(outline(tasks), 60 * MINUTE)).toBe(true);
  });

  test('pauses after 10 minutes without an answer, however late that runs, and remembers it', () => {
    const running = startChunk(chunked, chunkId, 0);
    expect(findRunning(pauseForgotten(running, 29 * MINUTE))).not.toBeNull();

    for (const change of [pauseForgotten, stillWorking]) {
      const late = change(running, 500 * MINUTE);
      expect(outline(late)).toMatchObject({
        loggedMs: 30 * MINUTE, runningSince: null, paused: true, forgotten: true,
      });
    }
    expect(elapsedMs(outline(running), 500 * MINUTE)).toBe(30 * MINUTE);
  });

  test('is cancelled by pausing or finishing in time, which is not remembered as forgotten', () => {
    const running = startChunk(chunked, chunkId, 0);
    for (const change of [pause, finishChunk]) {
      const after = outline(change(running, chunkId, 25 * MINUTE));
      expect(isCheckWaiting(after, 25 * MINUTE)).toBe(false);
      expect(wakeTimes(after, 10)).toBeNull();
      expect(after.forgotten).toBeUndefined();
    }
  });

  test('wakes the worker for the time limit, the question and the pause', () => {
    const resumed = startChunk(pause(startChunk(chunked, chunkId, 0), chunkId, 4 * MINUTE), chunkId, 50 * MINUTE);
    expect(wakeTimes(outline(resumed), 10)).toEqual({
      timeUp: 56 * MINUTE, check: 66 * MINUTE, pause: 76 * MINUTE,
    });
  });
});
