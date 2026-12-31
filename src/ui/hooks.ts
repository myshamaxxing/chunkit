import { useEffect, useState } from 'react';
import type { WxtStorageItem } from '#imports';
import { dayOf } from '../core/lenses';

/** Live value of a saved item. undefined until it has loaded. */
export function useStored<T>(item: WxtStorageItem<T, Record<string, unknown>>): T | undefined {
  const [value, setValue] = useState<T>();
  useEffect(() => {
    let current = true;
    const unwatch = item.watch((next) => {
      current = false; // a change arrived first, so ignore the slower initial read
      setValue(next);
    });
    item.getValue().then((v) => {
      if (current) setValue(v);
    });
    return () => {
      current = false;
      unwatch();
    };
  }, [item]);
  return value;
}

/** Today, as named by dayOf. Notices when midnight passes with the panel open. */
export function useToday(): string {
  const [day, setDay] = useState(() => dayOf(Date.now()));
  useEffect(() => {
    const id = setInterval(() => setDay(dayOf(Date.now())), 60_000);
    return () => clearInterval(id);
  }, []);
  return day;
}

/** Current time, refreshed every second while `ticking`. */
export function useNow(ticking: boolean): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!ticking) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [ticking]);
  return now;
}
