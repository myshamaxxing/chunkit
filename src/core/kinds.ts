// Kinds of work, so similar tasks can be done together. The AI suggests one and the user can change it.
export const KINDS = [
  { id: 'writing', name: 'Writing' },
  { id: 'reading', name: 'Reading' },
  { id: 'studying', name: 'Studying' },
  { id: 'messages', name: 'Emails and calls' },
  { id: 'admin', name: 'Admin' },
  { id: 'making', name: 'Making and building' },
  { id: 'errands', name: 'Errands' },
  { id: 'home', name: 'Home' },
  { id: 'other', name: 'Other' },
] as const;

export type Kind = (typeof KINDS)[number]['id'];

/** The kind the AI gave, if it is a real one. */
export function readKind(value: unknown): Kind | undefined {
  return KINDS.find((k) => k.id === value)?.id;
}
