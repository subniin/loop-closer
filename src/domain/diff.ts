import type { CpRow, Failure, RiskRow, Snapshot } from './types';

export interface RowDiff<T> { added: T[]; removed: T[]; changed: { lineageId: string; before: Partial<T>; after: Partial<T> }[] }

/** Compare two row sets by lineage id; `changed` lists only differing fields. */
export function diffRows<T extends { lineageId: string }>(a: T[], b: T[], fields: (keyof T)[]): RowDiff<T> {
  const byA = new Map(a.map((r) => [r.lineageId, r]));
  const byB = new Map(b.map((r) => [r.lineageId, r]));
  const changed: RowDiff<T>['changed'] = [];
  for (const [id, rb] of byB) {
    const ra = byA.get(id);
    if (!ra) continue;
    const before: Partial<T> = {};
    const after: Partial<T> = {};
    for (const f of fields) if (ra[f] !== rb[f]) { before[f] = ra[f]; after[f] = rb[f]; }
    if (Object.keys(after).length) changed.push({ lineageId: id, before, after });
  }
  return { added: b.filter((r) => !byA.has(r.lineageId)), removed: a.filter((r) => !byB.has(r.lineageId)), changed };
}

export function diffSnapshots(a: Snapshot, b: Snapshot): { risks: RowDiff<RiskRow>; failures: RowDiff<Failure>; cp: RowDiff<CpRow> } {
  return {
    risks: diffRows(a.risks, b.risks, ['prevention', 'detection', 's', 'o', 'd', 'ap', 'specialChar']),
    failures: diffRows(a.failures, b.failures, ['text', 'severity']),
    cp: diffRows(a.cp, b.cp, ['characteristic', 'specialChar', 'spec', 'evalMethod', 'sampleSize', 'frequency', 'controlMethod', 'reactionPlan']),
  };
}
