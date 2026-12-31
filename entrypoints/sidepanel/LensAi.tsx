// What each lens can ask the AI to do.
import { plainTitle } from '@/src/core/boring';
import { setKinds, setStars } from '@/src/core/tasks';
import { findKinds } from '@/src/lib/findKinds';
import { pickStars } from '@/src/lib/pickStars';
import { changeTasks } from '@/src/lib/store';
import AskAi from './AskAi';

type Items = { id: string; title: string; plainTitle?: string }[];

const plain = (items: Items) => items.map((i) => ({ id: i.id, title: plainTitle(i) }));

/** 80/20. With fewer than three there is nothing to choose between. */
export function AskStars({ what, items, goal }: { what: 'tasks' | 'chunks'; items: Items; goal?: string }) {
  if (items.length < 3) return null;
  return (
    <AskAi
      label={`⭐ Star the ${what} that matter most`}
      ask={async (key) => {
        const starred = await pickStars(key, plain(items), goal);
        await changeTasks((t) => setStars(t, items.map((i) => i.id), starred));
      }}
    />
  );
}

/** Time batching: only for tasks that have no kind yet, so the user's own choices stay. */
export function AskKinds({ items }: { items: Items }) {
  if (items.length === 0) return null;
  return (
    <AskAi
      label="Sort these by kind"
      ask={async (key) => {
        const kinds = await findKinds(key, plain(items));
        await changeTasks((t) => setKinds(t, kinds));
      }}
    />
  );
}
