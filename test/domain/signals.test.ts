import { describe, expect, test } from 'vitest';
import { computeSignals } from '../../src/domain/signals';
import { DEFAULT_SIGNAL_CONFIG as CFG } from '../../src/domain/types';
import { caliper, NOW, toolWearLinks } from '../fixtures';

const { snap, toolWear } = caliper();
const links = toolWearLinks(toolWear);

describe('computeSignals', () => {
  test('evidence-contradicted ratings and missing control plan', () => {
    expect(computeSignals('f1', snap, links, null, NOW, CFG).map((x) => x.kind).sort()).toEqual(['CP_MISSING', 'D_OVERRATED', 'O_UNDERRATED']);
  });
  test('stale after CAPA closed later than last approval', () => {
    const closed = [...links.slice(0, 3), { ...links[3], closedAt: '2026-12-06T00:00:00Z' }];
    expect(computeSignals('f1', snap, closed, '2026-12-01T00:00:00Z', NOW, CFG).some((x) => x.kind === 'STALE_AFTER_CAPA')).toBe(true);
    expect(computeSignals('f1', snap, closed, '2026-12-07T00:00:00Z', NOW, CFG).some((x) => x.kind === 'STALE_AFTER_CAPA')).toBe(false);
  });
  test('a CAPA whose FMEA review is recorded is not stale', () => {
    const closed = [...links.slice(0, 3), { ...links[3], closedAt: '2026-12-06T00:00:00Z' }];
    expect(computeSignals('f1', snap, closed, '2026-12-01T00:00:00Z', NOW, CFG, new Set(['CAPA-1'])).some((x) => x.kind === 'STALE_AFTER_CAPA')).toBe(false);
  });
  test('no evidence, no rating signals', () => {
    expect(computeSignals('f1', snap, [], null, NOW, CFG).filter((x) => x.kind === 'O_UNDERRATED')).toEqual([]);
  });
  test('AP high without open action', () => {
    const high = { ...snap, risks: snap.risks.map((r) => (r.lineageId === toolWear ? { ...r, ap: 'H' as const } : r)) };
    expect(computeSignals('f1', high, [], null, NOW, CFG).filter((x) => x.kind === 'AP_HIGH_NO_ACTION').map((x) => x.riskLineageId)).toEqual([toolWear]);
    const row = high.risks.find((r) => r.lineageId === toolWear)!;
    const withAction = { ...high, actions: [{ id: 'a1', lineageId: 'a1', riskId: row.id, kind: 'prevent' as const, text: 't', jiraIssueKey: null, targetO: null, targetD: null, status: 'open' as const }] };
    expect(computeSignals('f1', withAction, [], null, NOW, CFG).filter((x) => x.kind === 'AP_HIGH_NO_ACTION')).toEqual([]);
  });
  test('control plan row clears CP_MISSING', () => {
    const row = snap.risks.find((r) => r.lineageId === toolWear)!;
    const withCp = { ...snap, cp: [{ id: 'c1', lineageId: 'c1', riskId: row.id, stepNodeId: 'n', characteristic: '', charType: 'product' as const, specialChar: null, spec: '', evalMethod: '', sampleSize: '', frequency: '', controlMethod: '', reactionPlan: '', userEdited: [] }] };
    expect(computeSignals('f1', withCp, links, null, NOW, CFG).some((x) => x.kind === 'CP_MISSING')).toBe(false);
  });
});
