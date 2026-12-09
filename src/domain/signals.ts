import { dOverrated, escapedLinks, oUnderrated, recentCount } from './ranges';
import type { LinkedIssue, Signal, SignalConfig, Snapshot } from './types';

/** Deterministic "risk vs reality" checks (spec §6.7). No LLM involved. */
/** reviewed: CAPA keys whose FMEA review was recorded (revision from that CAPA, or "no change needed"). */
export function computeSignals(fmeaId: string, s: Snapshot, links: LinkedIssue[], lastApprovedAt: string | null, now: Date, cfg: SignalConfig, reviewed: Set<string> = new Set()): Signal[] {
  const out: Signal[] = [];
  for (const r of s.risks) {
    const mine = links.filter((l) => l.riskLineageId === r.lineageId);
    const push = (kind: Signal['kind'], detail: Record<string, unknown>) => out.push({ kind, fmeaId, riskLineageId: r.lineageId, detail });

    if (oUnderrated(r, links, now, cfg)) push('O_UNDERRATED', { count: recentCount(links, r.lineageId, now, cfg), o: r.o });
    if (dOverrated(r, links, cfg)) push('D_OVERRATED', { issueKeys: escapedLinks(r, links).map((l) => l.issueKey), d: r.d });
    if ((r.specialChar || mine.length > 0) && !s.cp.some((c) => c.riskId === r.id)) push('CP_MISSING', { specialChar: r.specialChar, linked: mine.length });
    for (const l of mine) {
      if (l.kind === 'CAPA' && l.closedAt && !reviewed.has(l.issueKey) && (lastApprovedAt === null || Date.parse(lastApprovedAt) < Date.parse(l.closedAt))) push('STALE_AFTER_CAPA', { issueKey: l.issueKey, closedAt: l.closedAt });
    }
    if (r.ap === 'H' && !s.actions.some((a) => a.riskId === r.id && a.status === 'open')) push('AP_HIGH_NO_ACTION', { s: r.s, o: r.o, d: r.d });
  }
  return out;
}
