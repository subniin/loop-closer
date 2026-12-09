import { beforeEach, describe, expect, test } from 'vitest';
import { MemoryStore } from '../../src/store/memoryStore';
import { FakeJira } from '../../src/jira/fakeJira';
import { approveDraft, importCsv } from '../../src/services/fmeaService';
import { linkIssue, saveEightD } from '../../src/services/capaService';
import { draftProposalAction, explainSignal, findCandidateRows, getRiskEvidence, listOpenReviews } from '../../src/rovo/actions';
import type { Deps } from '../../src/services/deps';
import { CALIPER_CSV, NOW, seqIds } from '../fixtures';

let store: MemoryStore, jira: FakeJira, deps: Deps, fmeaId: string, toolWear: string;

beforeEach(async () => {
  store = new MemoryStore();
  jira = new FakeJira();
  deps = { store, jira, newId: seqIds('s'), now: () => NOW };
  const r = await importCsv(deps, { title: 'Caliper machining', csvText: CALIPER_CSV, projectKey: null, accountId: 'acc1' });
  fmeaId = r.fmeaId;
  await approveDraft(deps, r.revisionId, 'acc1');
  const snap = await store.readSnapshot(r.revisionId);
  toolWear = snap.risks.find((x) => x.fcId === snap.failures.find((f) => f.text === 'Tool wear')!.id)!.lineageId;
  jira.texts['CAPA-1'] = { summary: 'Bore oversize at customer', description: 'root cause tool wear on spindle' };
  await saveEightD(deps, 'CAPA-1', { problem: '', rootCause: 'Tool wear', actions: '', origin: 'customer', escaped: true, kind: 'CAPA' });
  await linkIssue(deps, { issueKey: 'CAPA-1', fmeaId, riskLineageId: toolWear, source: 'manual' });
  await linkIssue(deps, { issueKey: 'NCR-1', fmeaId, riskLineageId: toolWear, source: 'manual' });
});

describe('Rovo actions', () => {
  test('findCandidateRows ranks rows across FMEAs with current ratings', async () => {
    const r = await findCandidateRows(deps, { issueKey: 'CAPA-1' });
    expect(r).toMatchObject({ ok: true, issueText: expect.stringContaining('tool wear') });
    expect((r as unknown as { candidates: { riskLineageId: string; o: number; fmeaTitle: string }[] }).candidates[0]).toMatchObject({ riskLineageId: toolWear, o: 3, fmeaTitle: 'Caliper machining' });
  });
  test('getRiskEvidence returns links, range and signals', async () => {
    const r = await getRiskEvidence(deps, { fmeaId, riskLineageId: toolWear });
    expect(r).toMatchObject({ ok: true, recentCount: 2, allowedRange: { o: [5, 10], d: [5, 10] } });
  });
  test('draftProposal rejects bad ratings and bad JSON without saving', async () => {
    expect(await draftProposalAction(deps, { issueKey: 'CAPA-1', fmeaId, changesJson: `[{"kind":"rate","riskLineageId":"${toolWear}","o":11,"rationale":""}]` }))
      .toEqual({ ok: false, message: 'O must be an integer 1-10' });
    expect((await draftProposalAction(deps, { issueKey: 'CAPA-1', fmeaId, changesJson: 'not json' })).ok).toBe(false);
    expect((await draftProposalAction(deps, { issueKey: 'CAPA-1', fmeaId, changesJson: '[{"kind":"delete"}]' })).ok).toBe(false);
    expect(await store.listProposalsByIssue('CAPA-1')).toEqual([]);
  });
  test('draftProposal saves a draft only', async () => {
    const ok = await draftProposalAction(deps, { issueKey: 'CAPA-1', fmeaId, changesJson: JSON.stringify([{ kind: 'rate', riskLineageId: toolWear, o: 6, d: 5, rationale: 'r' }]) });
    expect(ok).toMatchObject({ ok: true, message: 'Draft saved. An engineer must approve it in the Loop Closer panel.' });
    expect((await store.getProposal((ok as unknown as { proposalId: string }).proposalId))!.status).toBe('draft');
    expect((await jira.getIssueProperty('CAPA-1', 'loopcloser.review'))).toEqual({ status: 'pending' });
  });
  test('explainSignal and listOpenReviews', async () => {
    const e = await explainSignal(deps, { fmeaId, riskLineageId: toolWear, kind: 'D_OVERRATED' });
    expect(e).toMatchObject({ ok: true, signal: { kind: 'D_OVERRATED', detail: { issueKeys: ['CAPA-1'] } } });
    expect(await listOpenReviews(deps)).toEqual({ ok: true, issues: ['CAPA-1'] });
  });
  test('evidence hides issues the user cannot see', async () => {
    jira.hidden.add('NCR-1');
    const r = (await getRiskEvidence(deps, { fmeaId, riskLineageId: toolWear })) as unknown as { links: { issueKey: string }[]; hiddenIssues: number };
    expect(r.links.map((l) => l.issueKey)).toEqual(['CAPA-1']);
    expect(r.hiddenIssues).toBe(1);
  });
  test('unknown FMEA gives a message, not a throw', async () => {
    expect(await getRiskEvidence(deps, { fmeaId: 'nope', riskLineageId: toolWear })).toMatchObject({ ok: false });
  });
});
