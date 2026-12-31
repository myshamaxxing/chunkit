// Flowtime: after work stops, a break that fits how long it went on. Used by popup and side panel.
import { breakMinutes } from '../core/flowtime';
import { breakItem, lensesItem } from '../lib/store';
import { useStored } from './hooks';

export default function BreakSuggestion() {
  const workedMs = useStored(breakItem);
  const lenses = useStored(lensesItem);
  const minutes = workedMs ? breakMinutes(workedMs) : null;
  if (!workedMs || !minutes || !lenses?.flowtime) return null;
  return (
    <section className="box stack" role="status">
      <p>
        You kept going for {Math.floor(workedMs / 60_000)} min. A break of about {minutes} min would
        suit that.
      </p>
      <button className="btn self-start" onClick={() => breakItem.setValue(null)}>Got it</button>
    </section>
  );
}
