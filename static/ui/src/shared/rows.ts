import type { RiskRow, Snapshot } from './types';

export interface SheetRow { risk: RiskRow; step: string; stepId: string; element: string; elementId: string; fn: string; fe: string; fm: string; fc: string; openActions: number }

/** Flatten the structure tree and failure chain into one worksheet row per risk. */
export function sheetRows(s: Snapshot): SheetRow[] {
  const byId = <T extends { id: string }>(xs: T[]) => new Map(xs.map((x) => [x.id, x]));
  const nodes = byId(s.nodes), fns = byId(s.functions), fails = byId(s.failures);
  return s.risks.map((risk) => {
    const fm = fails.get(risk.fmId)!;
    const fc = fails.get(risk.fcId)!;
    const fn = fns.get(fm.functionId)!;
    const l3 = nodes.get(fn.nodeId)!;
    const l2 = (l3.parentId && nodes.get(l3.parentId)) || l3;
    const fe = s.links.filter((l) => l.fromId === fm.id).map((l) => fails.get(l.toId)!).map((f) => `${f.text} (${f.severity ?? '-'})`).join('; ');
    return { risk, step: l2.label, stepId: l2.id, element: l3.label, elementId: l3.id, fn: fn.text, fe, fm: fm.text, fc: fc.text, openActions: s.actions.filter((a) => a.riskId === risk.id && a.status === 'open').length };
  });
}

export const rowPath = (r: SheetRow) => `${r.step} › ${r.fm} › ${r.fc}`;
