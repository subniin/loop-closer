import type { CpRow, IdGen, Snapshot } from './types';

/**
 * Derive PFMEA control-plan rows from risk rows. A row that already exists for the same risk
 * keeps its id, lineage and every field the user edited by hand.
 */
export function deriveControlPlan(s: Snapshot, newId: IdGen): CpRow[] {
  const out: CpRow[] = [];
  for (const r of s.risks) {
    if (!r.prevention && !r.detection && !r.specialChar) continue;
    const fm = s.failures.find((f) => f.id === r.fmId)!;
    const fn = s.functions.find((f) => f.id === fm.functionId)!;
    const l3 = s.nodes.find((n) => n.id === fn.nodeId)!;
    const derived = {
      riskId: r.id,
      stepNodeId: l3.parentId ?? l3.id,
      characteristic: fn.text,
      charType: 'product' as const,
      specialChar: r.specialChar,
      spec: '',
      evalMethod: r.detection,
      sampleSize: '',
      frequency: '',
      controlMethod: [r.prevention, r.detection].filter(Boolean).join(' / '),
      reactionPlan: '',
    };
    const prev = s.cp.find((c) => c.riskId === r.id);
    if (!prev) {
      const id = newId();
      out.push({ id, lineageId: id, ...derived, userEdited: [] });
      continue;
    }
    const row: CpRow = { ...prev, ...derived, userEdited: [...prev.userEdited] };
    for (const f of prev.userEdited) (row as unknown as Record<string, unknown>)[f] = (prev as unknown as Record<string, unknown>)[f];
    out.push(row);
  }
  return out;
}
