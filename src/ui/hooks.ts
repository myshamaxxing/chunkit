import { useEffect, useState } from 'react';
import type { WxtStorageItem } from '#imports';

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
