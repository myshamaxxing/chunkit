// The 🥱 flag for a task or chunk, and the remedies to pick from once it is on.
import { useState } from 'react';
import { kindOf, lastTimeMs, orderRemedies, PAIRINGS, plainTitle, type RemedyId } from '@/src/core/boring';
import { KINDS, type Kind } from '@/src/core/kinds';
import { applyPlan, endQuest, setBoring, setQuest, tagItem, unfinishedChunks } from '@/src/core/tasks';
import type { Chunk, Task } from '@/src/core/types';
import { writeQuest } from '@/src/lib/quest';
import { apiKeyItem, changeTasks, remedyCountsItem, tasksItem } from '@/src/lib/store';
import { suggestChunks } from '@/src/lib/suggest';
import { useStored } from '@/src/ui/hooks';
import RemedyFacts from '@/src/ui/RemedyFacts';
import { Choice } from './TaskTagControls';

interface Props {
  task: Task;
  /** Left out when it is about the whole task. */
  chunk?: Chunk;
  /** Shrinking ends with smaller chunks to review, on the task's page. */
  onOpenTask?: (taskId: string) => void;
}

export default function Boring(props: Props) {
  const item = props.chunk ?? props.task;
  return (
    <>
      <button
        className={item.boring ? 'btn bg-gray-200' : 'btn'}
        aria-label="Boring"
        title="Boring"
        aria-pressed={item.boring === true}
        onClick={() => changeTasks((t) => setBoring(t, item.id, !item.boring))}
      >
        🥱
      </button>
      {item.boring && <Remedies {...props} />}
    </>
  );
}

function Remedies({ task, chunk, onOpenTask }: Props) {
  const item = chunk ?? task;
  const apiKey = useStored(apiKeyItem);
  const counts = useStored(remedyCountsItem);
  const helped = Boolean(item.plainTitle || item.toBeatMs || item.pairedWith);
  const [open, setOpen] = useState(!helped);
  const [asking, setAsking] = useState<'pair' | 'speedrun' | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  if (!counts || apiKey === undefined) return null;

  /** Only counts once the remedy is really in place. */
  async function picked(id: RemedyId) {
    const latest = await remedyCountsItem.getValue();
    await remedyCountsItem.setValue({ ...latest, [id]: (latest[id] ?? 0) + 1 });
    setAsking(null);
    setMessage('');
    setOpen(false);
  }

  async function withAi(id: RemedyId, work: (key: string) => Promise<void>) {
    setLoading(true);
    setMessage('');
    setAsking(null);
    try {
      await work(apiKey!);
      await picked(id);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  }

  const quest = () =>
    withAi('quest', async (key) => {
      const mission = await writeQuest(key, plainTitle(item), chunk && plainTitle(task));
      await changeTasks((t) => setQuest(t, item.id, mission));
    });

  const shrink = () =>
    withAi('shrink', async (key) => {
      // For a task with chunks, the next one to do is what gets smaller.
      const target = chunk ?? unfinishedChunks(task)[0];
      const split = target && [target.id];
      const plan = await suggestChunks(key, task, { split, tiny: true });
      await changeTasks((t) => applyPlan(t, task.id, plan, split));
      onOpenTask?.(task.id);
    });

  async function speedrun(kind = kindOf(task, chunk)) {
    setAsking('speedrun');
    if (!kind) return setMessage('What kind of work is this?');
    const toBeatMs = lastTimeMs(await tasksItem.getValue(), kind, chunk ? 'chunk' : 'task');
    if (toBeatMs === null) {
      const { name } = KINDS.find((k) => k.id === kind)!;
      return setMessage(`No time to race yet for “${name}”. Time this one, and you’ll have one for the next.`);
    }
    await changeTasks((t) => tagItem(t, item.id, { toBeatMs }));
    await picked('speedrun');
  }

  async function chooseKind(kind?: Kind) {
    await changeTasks((t) => tagItem(t, item.id, { kind }));
    if (kind) await speedrun(kind);
  }

  const run: Record<RemedyId, () => void> = {
    quest,
    shrink,
    speedrun: () => speedrun(),
    pair: () => {
      setMessage('What would make it nicer?');
      setAsking('pair');
    },
  };

  if (!open) {
    return (
      <div className="row w-full flex-wrap">
        <RemedyFacts item={item} />
        {item.plainTitle && (
          <button className="btn" onClick={() => changeTasks((t) => endQuest(t, item.id))}>Plain wording</button>
        )}
        <button className="btn" onClick={() => setOpen(true)}>Make it less boring</button>
      </div>
    );
  }
  return (
    <div className="box stack w-full" role="group" aria-label="Make it less boring">
      <p>Want to make it less boring?</p>
      <div className="row flex-wrap">
        {orderRemedies(counts)
          // A task with chunks isn't timed as a whole.
          .filter((r) => r.id !== 'speedrun' || chunk || task.chunks.length === 0)
          .map((r) => (
            <button key={r.id} className="btn" disabled={loading || (r.needsAi && !apiKey)} onClick={run[r.id]}>
              {r.name}
            </button>
          ))}
        <button className="btn" onClick={() => setOpen(false)}>Not now</button>
      </div>
      {!apiKey && <p className="muted">Quest mode and Shrink it need your API key, in Settings.</p>}
      {loading && <p role="status">Thinking…</p>}
      {message && <p role="status">{message}</p>}
      {asking === 'speedrun' && (
        <Choice label="Kind of work" none="No kind" value={kindOf(task, chunk)} options={KINDS} onChange={chooseKind} />
      )}
      {asking === 'pair' && (
        <div className="row flex-wrap">
          {PAIRINGS.map((pairedWith) => (
            <button
              key={pairedWith}
              className="btn"
              onClick={async () => {
                await changeTasks((t) => tagItem(t, item.id, { pairedWith }));
                await picked('pair');
              }}
            >
              {pairedWith}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
