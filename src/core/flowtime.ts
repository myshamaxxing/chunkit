// Flowtime: work for as long as it flows, then take a break that fits how long that was.
const MINUTE = 60_000;

/** Minutes of break that suit one stretch of work, or null if it was too short to need one. */
export function breakMinutes(workedMs: number): number | null {
  const worked = workedMs / MINUTE;
  if (worked < 10) return null;
  if (worked < 25) return 5;
  if (worked < 50) return 8;
  if (worked < 90) return 10;
  return 15;
}
