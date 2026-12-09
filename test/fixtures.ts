// Shared test fixtures: the caliper PFMEA used across domain and service tests.
import type { IdGen } from '../src/domain/types';

export const HEADER_P = 'Process Step,Work Element,Function,Failure Effect,S,Failure Mode,Failure Cause,Prevention Control,O,Detection Control,D,Special Characteristic';

export const CALIPER_CSV = HEADER_P + '\n'
  + 'Op30 Bore,Spindle (Machine),Bore dia 12.00±0.02,Brake drag,8,Bore oversize,Tool wear,Tool change per shift,3,Visual check per shift,3,SC\n'
  + 'Op30 Bore,Spindle (Machine),Bore dia 12.00±0.02,Brake drag,8,Bore oversize,Wrong offset,Setup sheet,2,First-piece check,4,\n'
  + 'Op40 Deburr,Operator (Man),Remove burr,Noise,5,Burr left,Skipped step,Checklist,x,Visual,6,\n';

export function seqIds(prefix = 'id'): IdGen {
  let n = 0;
  return () => `${prefix}${++n}`;
}

import { importFmeaCsv } from '../src/domain/csv';
import { EXAMPLE_AP_RULES } from '../src/domain/ap';
import type { Snapshot } from '../src/domain/types';

/** Imported caliper snapshot plus the Tool wear / Wrong offset lineage ids. */
export function caliper(): { snap: Snapshot; toolWear: string; wrongOffset: string } {
  const { snapshot } = importFmeaCsv(CALIPER_CSV, 'Caliper machining', EXAMPLE_AP_RULES, seqIds('b'));
  const fc = (t: string) => snapshot.failures.find((f) => f.role === 'FC' && f.text === t)!.id;
  const row = (t: string) => snapshot.risks.find((r) => r.fcId === fc(t))!.lineageId;
  return { snap: snapshot, toolWear: row('Tool wear'), wrongOffset: row('Wrong offset') };
}

import type { LinkedIssue } from '../src/domain/types';

export const NOW = new Date('2026-12-09T00:00:00Z');
let linkSeq = 0;
export function ncr(date: string, riskLineageId: string, extra: Partial<LinkedIssue> = {}): LinkedIssue {
  linkSeq++;
  return { id: `l${linkSeq}`, issueKey: `NCR-${linkSeq}`, kind: 'NCR', origin: 'internal', escaped: false, occurredAt: `${date}T00:00:00Z`, fmeaId: 'f1', riskLineageId, linkSource: 'manual', confirmed: true, closedAt: null, ...extra };
}
export function capa(date: string, riskLineageId: string, extra: Partial<LinkedIssue> = {}): LinkedIssue {
  return ncr(date, riskLineageId, { kind: 'CAPA', issueKey: 'CAPA-1', ...extra });
}
/** Three NCRs and one customer-escaped CAPA on Tool wear, all within 90 days of NOW. */
export function toolWearLinks(toolWear: string): LinkedIssue[] {
  return [ncr('2026-11-01', toolWear), ncr('2026-11-20', toolWear), ncr('2026-12-01', toolWear),
    capa('2026-12-05', toolWear, { origin: 'customer', escaped: true })];
}
