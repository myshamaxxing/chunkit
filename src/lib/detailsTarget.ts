// While a task's details box is on screen, text selected on a page goes into that box
// instead of making a new task. The side panel says so by holding a lock, which the
// browser releases by itself if the panel is closed.
const prefix = (windowId: number) => `details-box:${windowId}:`;

/** Called by the side panel. Returns a function that stops it. */
export function holdDetailsTarget(windowId: number, taskId: string): () => void {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  navigator.locks.request(prefix(windowId) + taskId, () => released);
  return release;
}

/** The task whose details box is on screen in this window, if any. */
export async function findDetailsTarget(windowId: number): Promise<string | null> {
  const { held = [] } = await navigator.locks.query();
  const name = held.find((l) => l.name?.startsWith(prefix(windowId)))?.name;
  return name ? name.slice(prefix(windowId).length) : null;
}
