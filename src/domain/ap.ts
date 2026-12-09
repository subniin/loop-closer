import type { Ap, ApRule } from './types';

export const EXAMPLE_AP_LABEL = "Example – replace with your organization's AP table";

// Example rules only. Not the AIAG-VDA handbook table; teams replace it in Settings.
export const EXAMPLE_AP_RULES: ApRule[] = [
  { sMin: 9, oMin: 4, dMin: 1, ap: 'H' },
  { sMin: 7, oMin: 6, dMin: 1, ap: 'H' },
  { sMin: 7, oMin: 4, dMin: 7, ap: 'H' },
  { sMin: 9, oMin: 2, dMin: 1, ap: 'M' },
  { sMin: 5, oMin: 4, dMin: 1, ap: 'M' },
  { sMin: 1, oMin: 6, dMin: 1, ap: 'M' },
  { sMin: 1, oMin: 1, dMin: 1, ap: 'L' },
];

/** First rule whose minimums are all met decides the Action Priority. */
export function computeAp(s: number, o: number, d: number, rules: ApRule[]): Ap {
  const hit = rules.find((r) => s >= r.sMin && o >= r.oMin && d >= r.dMin);
  return hit ? hit.ap : 'L';
}
