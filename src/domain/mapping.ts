import { allowedRange, escapedLinks, recentCount } from './ranges';
import type { LinkedIssue, ProposalChange, SignalConfig, Snapshot } from './types';

const STOP = new Set(['the', 'and', 'for', 'with', 'was', 'were', 'from', 'that', 'this', 'not']);
const tokens = (t: string) => new Set(t.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP.has(w)));

export interface CandidateRow { riskLineageId: string; stepLabel: string; fmText: string; fcText: string }

export function candidateRows(s: Snapshot): CandidateRow[] {
  return s.risks.map((r) => {
    const fm = s.failures.find((f) => f.id === r.fmId)!;
    const fc = s.failures.find((f) => f.id === r.fcId)!;
    const fn = s.functions.find((f) => f.id === fm.functionId)!;
    const l3 = s.nodes.find((n) => n.id === fn.nodeId)!;
    const step = s.nodes.find((n) => n.id === l3.parentId) ?? l3;
    return { riskLineageId: r.lineageId, stepLabel: step.label, fmText: fm.text, fcText: fc.text };
  });
}

/** Jaccard word overlap between issue text and each row; the no-Rovo mapping path. */
export function rankCandidates(text: string, rows: CandidateRow[], limit = 5): { riskLineageId: string; score: number }[] {
  const q = tokens(text);
  return rows
    .map((r) => {
      const t = tokens(`${r.stepLabel} ${r.fmText} ${r.fcText}`);
      const inter = [...t].filter((w) => q.has(w)).length;
      return { riskLineageId: r.riskLineageId, score: inter / (q.size + t.size - inter || 1) };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.riskLineageId.localeCompare(b.riskLineageId))
    .slice(0, limit);
}

/** Rule-based proposal: raise O/D to the evidence minimum, explained with fixed templates. */
export function buildSuggestion(s: Snapshot, riskLineageIds: string[], links: LinkedIssue[], now: Date, cfg: SignalConfig): ProposalChange[] {
  const out: ProposalChange[] = [];
  for (const id of riskLineageIds) {
    const r = s.risks.find((x) => x.lineageId === id);
    if (!r) continue;
    const range = allowedRange(r, links, now, cfg);
    const why: string[] = [];
    const change: ProposalChange & { kind: 'rate' } = { kind: 'rate', riskLineageId: id, rationale: '' };
    if (range.o[0] > r.o) {
      change.o = range.o[0];
      why.push(`${recentCount(links, id, now, cfg)} linked CAPA/NCR issues in the last ${cfg.windowDays} days; O ${r.o} is at or below ${cfg.oUnderratedMax}.`);
    }
    if (range.d[0] > r.d) {
      change.d = range.d[0];
      why.push(`Linked issue(s) ${escapedLinks(r, links).map((l) => l.issueKey).join(', ')} reached the customer or escaped detection; D ${r.d} rates detection as strong.`);
    }
    if (why.length) out.push({ ...change, rationale: why.join(' ') });
  }
  return out;
}
