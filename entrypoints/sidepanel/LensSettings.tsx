// Switches each optional lens on or off.
import { LENSES, type LensId } from '@/src/core/lenses';
import { lensesItem } from '@/src/lib/store';
import { useStored } from '@/src/ui/hooks';

export default function LensSettings() {
  const lenses = useStored(lensesItem);
  if (!lenses) return null;

  const set = (id: LensId, on: boolean) => lensesItem.setValue({ ...lenses, [id]: on });
  const abouts = [...new Set(LENSES.map((l) => l.about))];
  return (
    <section className="stack">
      <h2 className="font-semibold">Lenses</h2>
      <p className="muted">Optional ways to look at your list. Try one at a time.</p>
      {abouts.map((about) => (
        <fieldset key={about} className="stack">
          <legend className="font-semibold">{about}</legend>
          {LENSES.filter((l) => l.about === about).map((l) => (
            <label key={l.id} className="row items-start">
              <input
                type="checkbox"
                className="mt-1"
                aria-label={l.name}
                checked={lenses[l.id] === true}
                onChange={(e) => set(l.id, e.target.checked)}
              />
              <span>{l.name}<span className="muted block">{l.description}</span></span>
            </label>
          ))}
        </fieldset>
      ))}
    </section>
  );
}
