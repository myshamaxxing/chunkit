// What the AI says about every task it finds and chunk it suggests: its kind, and if it's a quick win.
import { KINDS, readKind } from '../core/kinds';
import type { AiTags } from '../core/types';

export const KIND_SCHEMA = { type: 'string', enum: KINDS.map((k) => k.id) };
export const KIND_RULE = `Kind: the sort of work it mainly is. "messages" covers emails, texts and calls. "admin" covers forms, bills, booking and planning. Use "other" only if nothing fits.`;

/** Goes in the prompt. */
export const TAG_RULES = `${KIND_RULE}
- Quick: true only if doing all of it takes about two minutes or less.`;

/** Goes in the schema, next to the title. */
export const TAG_SCHEMA = { kind: KIND_SCHEMA, quick: { type: 'boolean' } };

export function readTags(from: { kind?: unknown; quick?: unknown }): AiTags {
  return { kind: readKind(from.kind), quick: from.quick === true || undefined };
}
