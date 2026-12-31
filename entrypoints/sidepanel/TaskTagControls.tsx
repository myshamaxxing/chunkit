// The controls that lenses add to a task.
import { KINDS, type Kind } from '@/src/core/kinds';
import { DAY_PARTS, dayPart, hasSlot, PRIORITIES, SIZES, todaySize, type Lenses } from '@/src/core/lenses';
import { planToday, tagTask } from '@/src/core/tasks';
import type { ChunkTags, DayPart, Priority, Task, TodaySize } from '@/src/core/types';
import { changeTasks } from '@/src/lib/store';
import { useToday } from '@/src/ui/hooks';

interface Props {
  task: Task;
  tasks: Task[];
  /** Only these get a control. */
  lenses: Lenses;
}

export default function TaskTagControls({ task, tasks, lenses }: Props) {
  const day = useToday();
  const size = todaySize(task, day);
  if (!Object.values(lenses).some(Boolean)) return null;
  return (
    <div className="row flex-wrap">
      <MarkButtons item={task} lenses={lenses} onChange={(tags) => changeTasks((t) => tagTask(t, task.id, tags))} />
      {lenses.matrix && (
        <Choice
          label="Priority"
          none="Not sorted"
          value={task.priority}
          options={PRIORITIES}
          onChange={(priority?: Priority) => changeTasks((t) => tagTask(t, task.id, { priority }))}
        />
      )}
      {lenses.today && (
        <Choice
          label="Today"
          none="Not today"
          value={size}
          options={SIZES.map((s) => ({ ...s, full: s.id !== size && !hasSlot(tasks, s.id, day) }))}
          onChange={(next?: TodaySize) => changeTasks((t) => planToday(t, task.id, next ?? null, day))}
        />
      )}
      {lenses.batches && (
        <Choice
          label="Kind of work"
          none="No kind"
          value={task.kind}
          options={KINDS}
          onChange={(kind?: Kind) => changeTasks((t) => tagTask(t, task.id, { kind }))}
        />
      )}
      {lenses.blocks && (
        <Choice
          label="Part of the day"
          none="Any time"
          value={dayPart(task, day)}
          options={DAY_PARTS}
          onChange={(part?: DayPart) =>
            changeTasks((t) => tagTask(t, task.id, { block: part && { day, part } }))
          }
        />
      )}
    </div>
  );
}

interface MarksProps {
  item: ChunkTags;
  lenses: Lenses;
  onChange: (tags: ChunkTags) => void;
}

/** The marks that tasks and chunks have in common. */
export function MarkButtons({ item, lenses, onChange }: MarksProps) {
  return (
    <>
      {lenses.stars && (
        <button
          className="btn"
          aria-label="Matters most"
          title="Matters most"
          aria-pressed={item.starred === true}
          onClick={() => onChange({ starred: !item.starred })}
        >
          {item.starred ? '⭐' : '☆'}
        </button>
      )}
      {lenses.quick && (
        <button
          className={item.quick ? 'btn bg-gray-200' : 'btn'}
          aria-label="Quick win"
          title="Quick win: takes about 2 minutes"
          aria-pressed={item.quick === true}
          onClick={() => onChange({ quick: !item.quick })}
        >
          ⚡
        </button>
      )}
    </>
  );
}

interface ChoiceProps<T extends string> {
  label: string;
  /** The choice for nothing chosen. */
  none: string;
  value: T | undefined;
  options: readonly { id: T; name: string; full?: boolean }[];
  onChange: (value?: T) => void;
}

export function Choice<T extends string>({ label, none, value, options, onChange }: ChoiceProps<T>) {
  return (
    <select
      className="input"
      aria-label={label}
      value={value ?? ''}
      onChange={(e) => onChange((e.target.value || undefined) as T | undefined)}
    >
      <option value="">{none}</option>
      {options.map((o) => (
        <option key={o.id} value={o.id} disabled={o.full}>{o.name}{o.full && ' (full)'}</option>
      ))}
    </select>
  );
}
