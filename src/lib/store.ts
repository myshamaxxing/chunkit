// Saved data. Popup, side panel and background all share it through browser storage.
import { storage } from '#imports';
import { DEFAULT_CHUNK_MIN } from '../core/tasks';
import { upgradeToV2 } from '../core/migrate';
import type { Import, Task } from '../core/types';

export const tasksItem = storage.defineItem<Task[]>('local:tasks', {
  fallback: [],
  version: 2,
  migrations: { 2: (saved: unknown) => upgradeToV2(saved, Date.now()) },
});
/** Imported texts whose tasks still have to be picked. Kept until the user picks or dismisses them. */
export const importsItem = storage.defineItem<Import[]>('local:imports', { fallback: [] });
export const apiKeyItem = storage.defineItem<string>('local:apiKey', { fallback: '' });

/** How long the user wants chunks to be. Stays the same until they change it. */
export const chunkMinItem = storage.defineItem<number>('local:chunkMin', {
  fallback: DEFAULT_CHUNK_MIN,
});

/** Let the AI give each chunk its own time limit, instead of the same length for all. */
export const mixedLengthsItem = storage.defineItem<boolean>('local:mixedLengths', { fallback: false });

/** What was just done, for the message in the popup and side panel. No chunkId: the task itself. */
export interface LastDone {
  taskId: string;
  chunkId: string | null;
}
export const lastDoneItem = storage.defineItem<LastDone | null>('session:lastDone', { fallback: null });

/** Set by the right-click menu: the side panel in that window should show the text it sent. */
export interface OpenRequest {
  windowId: number;
}
export const openRequestItem = storage.defineItem<OpenRequest | null>('session:openRequest', {
  fallback: null,
});

/** Selected text on its way to the details box that is on screen. */
export interface AddedText {
  id: string;
  taskId: string;
  text: string;
}
export const addedTextItem = storage.defineItem<AddedText | null>('session:addedText', {
  fallback: null,
});

/** Read, change, save. The lock stops the popup and side panel overwriting each other. */
export async function changeTasks(change: (tasks: Task[]) => Task[]): Promise<void> {
  await navigator.locks.request('tasks', async () => {
    await tasksItem.setValue(change(await tasksItem.getValue()));
  });
}

export async function changeImports(change: (imports: Import[]) => Import[]): Promise<void> {
  await navigator.locks.request('imports', async () => {
    await importsItem.setValue(change(await importsItem.getValue()));
  });
}
