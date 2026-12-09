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

const isRating = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 10;
const hasText = (v: unknown) => typeof v === 'string' && v.trim() !== '';

/**
 * Error messages for invalid changes; empty array means valid.
 * enforceRange (agent path): ratings must stay inside the evidence range and may not go below today's value.
 */
export function validateChanges(changes: ProposalChange[], s: Snapshot, links: LinkedIssue[], now: Date, cfg: SignalConfig, enforceRange: boolean): string[] {
  const errors: string[] = [];
  for (const c of changes) {
    if (c.kind === 'addCause') {
      if (!s.failures.some((f) => f.role === 'FM' && f.lineageId === c.fmLineageId)) { errors.push(`Unknown FM lineage ${c.fmLineageId}`); continue; }
      if (!hasText(c.text)) errors.push('text is required');
      if (!isRating(c.o)) errors.push('O must be an integer 1-10');
      if (!isRating(c.d)) errors.push('D must be an integer 1-10');
      continue;
    }
    const risk = s.risks.find((r) => r.lineageId === c.riskLineageId);
    if (!risk) { errors.push(`Unknown risk lineage ${c.riskLineageId}`); continue; }
    if (c.kind === 'addControl') {
      if (c.control !== 'prevention' && c.control !== 'detection') errors.push('control must be "prevention" or "detection"');
      if (!hasText(c.text)) errors.push('text is required');
      continue;
    }
    const values: ['O' | 'D', number | undefined, number][] = [['O', c.o, risk.o], ['D', c.d, risk.d]];
    const range = allowedRange(risk, links, now, cfg);
    for (const [field, v, current] of values) {
      if (v === undefined) continue;
      if (!isRating(v)) { errors.push(`${field} must be an integer 1-10`); continue; }
      if (!enforceRange) continue;
      const min = field === 'O' ? range.o[0] : range.d[0];
      if (v < min && min > current) errors.push(`Proposed ${field} ${v} is below the evidence-based minimum ${min} for ${c.riskLineageId}`);
      else if (v < current) errors.push(`Proposed ${field} ${v} lowers the current rating ${current} for ${c.riskLineageId}; only an engineer can lower ratings`);
    }
  }
  return errors;
}
