// Lenses: optional ways of looking at the list. Each one is switched on in Settings.
import { KINDS } from './kinds';
import type { Chunk, DayPart, Task, TodaySize } from './types';

export type LensId = 'matrix' | 'stars' | 'today' | 'batches' | 'blocks' | 'quick' | 'flowtime';
export type Lenses = Partial<Record<LensId, boolean>>;

interface Lens {
  id: LensId;
  about: 'What to do' | 'When to do it' | 'How to work';
  name: string;
  description: string;
  /** The name of its own view of the list, if it has one. */
  view?: string;
}

export const LENSES: Lens[] = [
  {
    id: 'matrix', about: 'What to do', name: 'Priority matrix', view: 'Matrix',
    description: 'Sort tasks by whether they are urgent, important, both or neither.',
  },
  {
    id: 'stars', about: 'What to do', name: '80/20',
    description: 'The AI stars the few tasks or chunks that matter most. You can change the stars.',
  },
  {
    id: 'today', about: 'What to do', name: '1-3-5', view: 'Today',
    description: 'Pick 1 big, 3 medium and 5 small tasks for today. It starts empty every day.',
  },
  {
    id: 'batches', about: 'When to do it', name: 'Time batching', view: 'Batches',
    description: 'See similar tasks together, such as all your emails, so you switch gears less.',
  },
  {
    id: 'blocks', about: 'When to do it', name: 'Time blocking', view: 'Blocks',
    description: 'Put tasks in the morning, afternoon or evening. No clock times. It starts empty every day.',
  },
  {
    id: 'quick', about: 'How to work', name: '2-minute rule', view: 'Quick wins',
    description: 'Keep tiny tasks and chunks in one pile, for when you want an easy start.',
  },
  {
    id: 'flowtime', about: 'How to work', name: 'Flowtime',
    description: 'Work for as long as it flows. When you stop, get a break that fits how long you worked.',
  },
];

export type ListView = LensId | 'list';

/** The views to choose from. Empty when there is only the plain list. */
export function viewsFor(lenses: Lenses): { id: ListView; name: string }[] {
  const views = LENSES.flatMap((l) => (l.view && lenses[l.id] ? [{ id: l.id, name: l.view }] : []));
  return views.length === 0 ? [] : [{ id: 'list', name: 'List' }, ...views];
}

export const PRIORITIES = [
  { id: 'both', name: 'Urgent and important', heading: 'Do first' },
  { id: 'important', name: 'Important', heading: 'Make time for' },
  { id: 'urgent', name: 'Urgent', heading: 'Get out of the way' },
  { id: 'neither', name: 'Neither', heading: 'Can wait' },
] as const;

export const SIZES = [
  { id: 'big', name: 'Big', slots: 1 },
  { id: 'medium', name: 'Medium', slots: 3 },
  { id: 'small', name: 'Small', slots: 5 },
] as const;

export const DAY_PARTS = [
  { id: 'morning', name: 'Morning' },
  { id: 'afternoon', name: 'Afternoon' },
  { id: 'evening', name: 'Evening' },
] as const;

/** Names the user's own calendar day, so choices made for "today" end by themselves overnight. */
export function dayOf(now: number): string {
  return new Date(now).toDateString();
}

export function todaySize(task: Task, day: string): TodaySize | undefined {
  return task.today?.day === day ? task.today.size : undefined;
}

export function dayPart(task: Task, day: string): DayPart | undefined {
  return task.block?.day === day ? task.block.part : undefined;
}

/** Finished tasks keep their slot, so today stays at 1-3-5. */
export function hasSlot(tasks: Task[], size: TodaySize, day: string): boolean {
  const { slots } = SIZES.find((s) => s.id === size)!;
  return tasks.filter((t) => todaySize(t, day) === size).length < slots;
}

export interface Group {
  /** Empty for the plain list. */
  heading: string;
  tasks: Task[];
}

/** The unfinished tasks as this view arranges them. Every one is in exactly one group. */
export function groupTasks(tasks: Task[], view: ListView, lenses: Lenses, day: string): Group[] {
  const open = tasks.filter((t) => t.finishedAt === null);
  const having = (test: (t: Task) => boolean) => open.filter(test);

  switch (view) {
    case 'matrix':
      return [
        ...PRIORITIES.map((p) => ({ heading: p.heading, tasks: having((t) => t.priority === p.id) })),
        { heading: 'Not sorted yet', tasks: having((t) => t.priority === undefined) },
      ].filter((g) => g.tasks.length > 0);
    case 'today':
      return [
        ...SIZES.map((s) => {
          const chosen = tasks.filter((t) => todaySize(t, day) === s.id);
          const done = chosen.filter((t) => t.finishedAt !== null).length;
          return {
            heading: `${s.name}: ${chosen.length} of ${s.slots} picked${done > 0 ? `, ${done} done` : ''}`,
            tasks: chosen.filter((t) => t.finishedAt === null),
          };
        }),
        { heading: 'Not today', tasks: having((t) => todaySize(t, day) === undefined) },
      ].filter((g) => g.heading !== 'Not today' || g.tasks.length > 0);
    case 'batches':
      return [
        ...KINDS.map((k) => ({ heading: k.name, tasks: having((t) => t.kind === k.id) })),
        { heading: 'No kind yet', tasks: having((t) => t.kind === undefined) },
      ].filter((g) => g.tasks.length > 0);
    case 'blocks':
      return [
        ...DAY_PARTS.map((p) => ({ heading: p.name, tasks: having((t) => dayPart(t, day) === p.id) })),
        { heading: 'Any time', tasks: having((t) => dayPart(t, day) === undefined) },
      ].filter((g) => g.heading !== 'Any time' || g.tasks.length > 0);
    case 'quick':
      return [
        { heading: 'Quick wins', tasks: having((t) => t.quick === true) },
        { heading: 'Everything else', tasks: having((t) => !t.quick) },
      ].filter((g) => g.tasks.length > 0);
    default:
      return [{
        heading: '',
        tasks: lenses.stars ? [...having((t) => t.starred === true), ...having((t) => !t.starred)] : open,
      }];
  }
}

/** Quick chunks of any unfinished task. Tasks that are quick themselves are in groupTasks. */
export function quickChunks(tasks: Task[]): { task: Task; chunk: Chunk }[] {
  return tasks
    .filter((t) => t.finishedAt === null)
    .flatMap((task) =>
      task.chunks.filter((c) => c.quick && c.doneAt === null).map((chunk) => ({ task, chunk })),
    );
}
