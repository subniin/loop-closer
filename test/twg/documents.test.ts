import { expect, test } from 'vitest';
import { buildRiskDocuments, removedRowIds } from '../../src/twg/documents';
import { caliper } from '../fixtures';
import type { Fmea, Revision } from '../../src/domain/types';

const { snap, toolWear } = caliper();
const fmea: Fmea = { id: 'f1', type: 'P', title: 'Caliper machining', scope: '', ownerAccountId: 'a', currentRevisionId: 'r2', projectKey: null };
const rev: Revision = { id: 'r2', fmeaId: 'f1', revLabel: 'B', status: 'approved', baseRevisionId: 'r1', createdBy: 'a', approvedBy: 'a', approvedAt: '2026-12-09T10:00:00.000Z', sourceIssueKey: 'QC-1', createdAt: '2026-12-09T10:00:00.000Z' };

test('removed rows are reported for deletion by external id', () => {
  const next = { ...snap, risks: snap.risks.filter((r) => r.lineageId === toolWear) };
  expect(removedRowIds('f1', snap, next)).toEqual([`f1:${snap.risks.find((r) => r.lineageId !== toolWear)!.lineageId}`]);
});

test('one searchable document per risk row, stable id per FMEA row', () => {
  const docs = buildRiskDocuments(fmea, rev, snap, 'https://site.atlassian.net/jira/apps/x/y', 42);
  expect(docs).toHaveLength(2);
  const d = docs.find((x) => x.id === `f1:${toolWear}`)!;
  expect(d).toMatchObject({
    schemaVersion: '1.0',
    updateSequenceNumber: 42,
    displayName: 'FMEA risk: Op30 Bore › Bore oversize › Tool wear (Caliper machining)',
    url: 'https://site.atlassian.net/jira/apps/x/y',
    lastUpdatedAt: '2026-12-09T10:00:00.000Z',
    permissions: [{ accessControls: [{ principals: [{ type: 'ATLASSIAN_WORKSPACE' }] }] }],
    'atlassian:document': { type: { category: 'DOCUMENT' }, content: { mimeType: 'text/plain' } },
  });
  const text = (d['atlassian:document'] as { content: { text: string } }).content.text;
  expect(text).toContain('S8 O3 D3');
  expect(text).toContain('Prevention: Tool change per shift');
  expect(text).toContain('Rev B approved 2026-12-09 from QC-1');
});
