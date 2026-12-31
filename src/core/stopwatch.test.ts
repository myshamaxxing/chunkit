import { describe, expect, test } from 'vitest';
import { elapsedMs, isCheckWaiting, wakeTimes } from './stopwatch';
import {
  addChunk, findRunning, finishChunk, newTask, pause, pauseForgotten, startChunk, startTask, stillWorking,
} from './tasks';
import type { Task } from './types';

const MINUTE = 60_000;
const task = newTask('Essay', 0);
const chunked = addChunk([task], task.id, 'Outline', 0);
const chunkId = chunked[0]!.chunks[0]!.id;
const outline = (tasks: Task[]) => tasks[0]!.chunks[0]!;

describe('"Still working on this?"', () => {
  test.each([
    ['chunk', startChunk(chunked, chunkId, 0), outline],
    ['task without chunks', startTask([task], task.id, 0), (tasks: Task[]) => tasks[0]!],
  ])('is asked after 60 minutes on a %s, and again 60 minutes after the answer', (_, running, watch) => {
    expect(isCheckWaiting(watch(running), 59 * MINUTE)).toBe(false);
    expect(isCheckWaiting(watch(running), 60 * MINUTE)).toBe(true);
    const answered = stillWorking(running, 62 * MINUTE);
    expect(isCheckWaiting(watch(answered), 121 * MINUTE)).toBe(false);
    expect(isCheckWaiting(watch(answered), 122 * MINUTE)).toBe(true);
  });

  test('waits a full 60 minutes again after resuming', () => {
    let tasks = pause(startChunk(chunked, chunkId, 0), chunkId, 25 * MINUTE);
    tasks = startChunk(tasks, chunkId, 100 * MINUTE);
    expect(isCheckWaiting(outline(tasks), 159 * MINUTE)).toBe(false);
    expect(isCheckWaiting(outline(tasks), 160 * MINUTE)).toBe(true);
  });

  test('pauses after 10 minutes without an answer, however late that runs, and remembers it', () => {
    const running = startChunk(chunked, chunkId, 0);
    expect(findRunning(pauseForgotten(running, 69 * MINUTE))).not.toBeNull();

    for (const change of [pauseForgotten, stillWorking]) {
      const late = change(running, 500 * MINUTE);
      expect(outline(late)).toMatchObject({
        loggedMs: 70 * MINUTE, runningSince: null, paused: true, forgotten: true,
      });
    }
    expect(elapsedMs(outline(running), 500 * MINUTE)).toBe(70 * MINUTE);
  });

  test('is cancelled by pausing or finishing in time, which is not remembered as forgotten', () => {
    const running = startChunk(chunked, chunkId, 0);
    for (const change of [pause, finishChunk]) {
      const after = outline(change(running, chunkId, 65 * MINUTE));
      expect(isCheckWaiting(after, 65 * MINUTE)).toBe(false);
      expect(wakeTimes(after)).toBeNull();
      expect(after.forgotten).toBeUndefined();
    }
  });

  test('wakes the worker for the question and the pause', () => {
    const resumed = startChunk(pause(startChunk(chunked, chunkId, 0), chunkId, 4 * MINUTE), chunkId, 50 * MINUTE);
    expect(wakeTimes(outline(resumed))).toEqual({ check: 110 * MINUTE, pause: 120 * MINUTE });
  });
});
