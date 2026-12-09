import { candidateRows } from '../domain/mapping';
import type { types } from '@forge/teamwork-graph';
import type { Fmea, Revision, Snapshot } from '../domain/types';

/** Teamwork Graph `atlassian:document` objects, one per FMEA risk row, so Rovo Search/Chat can find them. */
export function buildRiskDocuments(fmea: Fmea, rev: Revision, s: Snapshot, appUrl: string, seq: number): types.DocumentObject[] {
  const rows = candidateRows(s);
  const at = rev.approvedAt ?? new Date().toISOString();
  return s.risks.map((r) => {
    const c = rows.find((x) => x.riskLineageId === r.lineageId)!;
    const text = [
      `${fmea.type === 'P' ? 'PFMEA' : 'DFMEA'} "${fmea.title}" — ${c.stepLabel}`,
      `Failure mode: ${c.fmText}. Failure cause: ${c.fcText}.`,
      `S${r.s} O${r.o} D${r.d}, Action Priority ${r.ap}${r.specialChar ? `, special characteristic ${r.specialChar}` : ''}.`,
      `Prevention: ${r.prevention || '—'}. Detection: ${r.detection || '—'}.`,
      `Rev ${rev.revLabel} approved ${at.slice(0, 10)}${rev.sourceIssueKey ? ` from ${rev.sourceIssueKey}` : ''}.`,
    ].join('\n');
    return {
      schemaVersion: '1.0',
      id: `${fmea.id}:${r.lineageId}`,
      updateSequenceNumber: seq,
      displayName: `FMEA risk: ${c.stepLabel} › ${c.fmText} › ${c.fcText} (${fmea.title})`,
      url: appUrl,
      createdAt: at,
      lastUpdatedAt: at,
      permissions: [{ accessControls: [{ principals: [{ type: 'ATLASSIAN_WORKSPACE' as const }] }] }],
      'atlassian:document': { type: { category: 'DOCUMENT' as const }, content: { mimeType: 'text/plain', text } },
    };
  });
}

/** External ids of rows that existed before but not after (to delete from the graph). */
export function removedRowIds(fmeaId: string, before: Snapshot, after: Snapshot): string[] {
  const keep = new Set(after.risks.map((r) => r.lineageId));
  return before.risks.filter((r) => !keep.has(r.lineageId)).map((r) => `${fmeaId}:${r.lineageId}`);
}
