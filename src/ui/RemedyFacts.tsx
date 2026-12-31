// What the user chose to make something less boring, in one line. Nothing if they chose nothing.
import { formatClock } from '../core/log';
import type { ChunkTags } from '../core/types';

export default function RemedyFacts({ item }: { item: ChunkTags }) {
  const facts = [
    item.pairedWith && `🎧 With: ${item.pairedWith}`,
    item.toBeatMs && `🏁 Last time: ${formatClock(item.toBeatMs)}`,
  ].filter(Boolean);
  return facts.length > 0 && <p className="muted">{facts.join(' · ')}</p>;
}
