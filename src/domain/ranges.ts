import type { LinkedIssue, ProposalChange, RiskRow, SignalConfig, Snapshot } from './types';

const DAY = 86_400_000;

/** Linked issues on this risk row that occurred within the configured window. */
export function recentCount(links: LinkedIssue[], riskLineageId: string, now: Date, cfg: SignalConfig): number {
  const since = now.getTime() - cfg.windowDays * DAY;
  return links.filter((l) => l.riskLineageId === riskLineageId && Date.parse(l.occurredAt) >= since).length;
}

export function oUnderrated(risk: RiskRow, links: LinkedIssue[], now: Date, cfg: SignalConfig): boolean {
  return recentCount(links, risk.lineageId, now, cfg) >= cfg.minCount && risk.o <= cfg.oUnderratedMax;
}

export function escapedLinks(risk: RiskRow, links: LinkedIssue[]): LinkedIssue[] {
  return links.filter((l) => l.riskLineageId === risk.lineageId && (l.origin === 'customer' || l.escaped));
}

export function dOverrated(risk: RiskRow, links: LinkedIssue[], cfg: SignalConfig): boolean {
  return escapedLinks(risk, links).length > 0 && risk.d <= cfg.dOverratedMax;
}

/** Evidence-based floor for agent-proposed ratings: evidence can only push O/D up. */
export function allowedRange(risk: RiskRow, links: LinkedIssue[], now: Date, cfg: SignalConfig): { o: [number, number]; d: [number, number] } {
  return {
    o: oUnderrated(risk, links, now, cfg) ? [Math.max(risk.o, cfg.oUnderratedMax + 1), 10] : [1, 10],
    d: dOverrated(risk, links, cfg) ? [Math.max(risk.d, cfg.dOverratedMax + 1), 10] : [1, 10],
  };
}

const isRating = (v: number) => Number.isInteger(v) && v >= 1 && v <= 10;

/** Error messages for invalid changes; empty array means valid. */
export function validateChanges(changes: ProposalChange[], s: Snapshot, links: LinkedIssue[], now: Date, cfg: SignalConfig, enforceRange: boolean): string[] {
  const errors: string[] = [];
  for (const c of changes) {
    if (c.kind === 'addControl') continue;
    const values: [string, number | undefined][] = [['O', c.o], ['D', c.d]];
    for (const [field, v] of values) if (v !== undefined && !isRating(v)) errors.push(`${field} must be an integer 1-10`);
    if (c.kind !== 'rate' || !enforceRange) continue;
    const risk = s.risks.find((r) => r.lineageId === c.riskLineageId);
    if (!risk) { errors.push(`Unknown risk lineage ${c.riskLineageId}`); continue; }
    const range = allowedRange(risk, links, now, cfg);
    if (c.o !== undefined && isRating(c.o) && c.o < range.o[0]) errors.push(`Proposed O ${c.o} is below the evidence-based minimum ${range.o[0]} for ${c.riskLineageId}`);
    if (c.d !== undefined && isRating(c.d) && c.d < range.d[0]) errors.push(`Proposed D ${c.d} is below the evidence-based minimum ${range.d[0]} for ${c.riskLineageId}`);
  }
  return errors;
}
