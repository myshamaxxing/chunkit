// Saved data. Popup, side panel and background all share it through browser storage.
import { storage } from '#imports';
import { upgradeToV3 } from '../core/migrate';
import type { RemedyCounts } from '../core/boring';
import type { Lenses, ListView } from '../core/lenses';
import type { Import, Task } from '../core/types';

/** The tasks exactly as they were before time limits were removed, in case that is ever needed. */
const tasksBackupItem = storage.defineItem<unknown>('local:tasksBeforeV3', { fallback: null });

export const tasksItem = storage.defineItem<Task[]>('local:tasks', {
  fallback: [],
  version: 3,
  migrations: {
    // Also covers version 1.
    3: async (saved: unknown) => {
      if ((await tasksBackupItem.getValue()) === null) await tasksBackupItem.setValue(saved);
      return upgradeToV3(saved, Date.now());
    },
  },
});
/** Imported texts whose tasks still have to be picked. Kept until the user picks or dismisses them. */
export const importsItem = storage.defineItem<Import[]>('local:imports', { fallback: [] });
export const apiKeyItem = storage.defineItem<string>('local:apiKey', { fallback: '' });

/** Which optional lenses are on. All are off at first. */
export const lensesItem = storage.defineItem<Lenses>('local:lenses', { fallback: {} });
/** The last view of the list the user chose. */
export const listViewItem = storage.defineItem<ListView>('local:listView', { fallback: 'list' });

/** Which remedies for boring work the user picks, to offer the favourite first. */
export const remedyCountsItem = storage.defineItem<RemedyCounts>('local:remedyCounts', { fallback: {} });

/** What was just done, for the message in the popup and side panel. No chunkId: the task itself. */
export interface LastDone {
  taskId: string;
  chunkId: string | null;
}
export const lastDoneItem = storage.defineItem<LastDone | null>('session:lastDone', { fallback: null });

/** How long the stretch of work that just stopped was, for suggesting a break. */
export const breakItem = storage.defineItem<number | null>('session:break', { fallback: null });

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
