// Text that may hold several tasks: pasted, uploaded, or sent from a page.
// It waits for the user to pick which tasks to keep, and nothing is added before that.
import { newTask } from './tasks';
import type { FoundTask, Import, Task } from './types';

/** Longer text than this is refused, so one file can't use up a huge amount of AI. */
export const MAX_IMPORT_CHARS = 50_000;

const SHORTENED_TITLE = 60;
/** Longer than this, or on several lines, is more than a title. */
const MAX_TITLE = 100;

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();

/** One short line can be added as a task straight away, with nothing to review. */
export function isTitle(text: string): boolean {
  const clean = text.trim();
  return clean.length <= MAX_TITLE && !clean.includes('\n');
}

/** A short first line above the rest is a heading, so use it. Otherwise use the opening words. */
function openingTitle(text: string): string {
  const [first = '', ...rest] = text.split('\n').map(oneLine).filter(Boolean);
  if (rest.length > 0 && first.length <= MAX_TITLE) return first.replace(/^#+ /, '');
  const words = [first, ...rest].join(' ');
  if (words.length <= SHORTENED_TITLE) return words;
  return `${words.slice(0, SHORTENED_TITLE).replace(/\s+\S*$/, '').replace(/[.,;:]+$/, '')}…`;
}

/** The whole text as a single task. A shortened title is a stand-in until the AI names it. */
export function asOneTask(text: string): FoundTask {
  const clean = text.trim();
  const id = crypto.randomUUID();
  return isTitle(clean)
    ? { id, title: oneLine(clean) }
    : { id, title: openingTitle(clean), details: clean, provisional: true };
}

/** Each line as a task, without its bullet, number or checkbox. Needs no AI. */
export function splitLines(text: string): FoundTask[] {
  return text
    .split('\n')
    .map((line) => line.trim().replace(/^(#+|[-*•–]|\d+[.)])\s+/, '').replace(/^\[[ xX]?\]\s*/, ''))
    .filter((line) => /[\p{L}\p{N}]/u.test(line))
    .map(asOneTask);
}

/** One short line is already a task, so there is nothing left to look for. */
export function newImport(text: string): Import {
  return { id: crypto.randomUUID(), text: text.trim(), found: isTitle(text) ? [asOneTask(text)] : null };
}

/** null means the text still has to be looked through. */
export function setFound(imports: Import[], id: string, found: FoundTask[] | null): Import[] {
  return imports.map((i) => (i.id === id ? { ...i, found } : i));
}

export function renameFound(imports: Import[], foundId: string, title: string): Import[] {
  return imports.map((i) => ({
    ...i,
    found: i.found?.map((f) => (f.id === foundId ? { ...f, title, provisional: undefined } : f)) ?? null,
  }));
}

export function removeImport(imports: Import[], id: string): Import[] {
  return imports.filter((i) => i.id !== id);
}

/** Puts the picked tasks at the top of the list, in the order they were found. */
export function addFound(tasks: Task[], picked: FoundTask[], now: number): Task[] {
  const added = picked.map(({ title, details, kind, quick, provisional }) => ({
    ...newTask(title, now),
    ...(details && { details }),
    ...(kind && { kind }),
    ...(quick && { quick }),
    ...(!provisional && { titleSettled: true }),
  }));
  return [...added, ...tasks];
}
