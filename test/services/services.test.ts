import { beforeEach, describe, expect, test } from 'vitest';
import { MemoryStore } from '../../src/store/memoryStore';
import { FakeJira } from '../../src/jira/fakeJira';
import { ConflictError, ValidationError } from '../../src/services/errors';
import { approveDraft, createDraft, diff, importCsv, saveDraft } from '../../src/services/fmeaService';
import { approveProposal, draftProposal, getPanel, linkIssue, markNoChange, rejectProposal, saveEightD, suggest, unlinkIssue } from '../../src/services/capaService';
import { ForbiddenError } from '../../src/services/errors';
import { recompute } from '../../src/services/signalService';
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
  const fc = snap.failures.find((f) => f.text === 'Tool wear')!;
  toolWear = snap.risks.find((x) => x.fcId === fc.id)!.lineageId;
});

/** CAPA-1 from a customer complaint plus two recent NCRs on Tool wear. */
async function evidence() {
  await saveEightD(deps, 'CAPA-1', { problem: 'Bore oversize at customer', rootCause: 'Tool wear', actions: 'Tool life counter', origin: 'customer', escaped: true, kind: 'CAPA' });
  await linkIssue(deps, { issueKey: 'CAPA-1', fmeaId, riskLineageId: toolWear, source: 'manual' });
  await linkIssue(deps, { issueKey: 'NCR-1', fmeaId, riskLineageId: toolWear, source: 'manual' });
  await linkIssue(deps, { issueKey: 'NCR-2', fmeaId, riskLineageId: toolWear, source: 'manual' });
}

describe('import and drafts', () => {
  test('import creates FMEA with approved Rev A as current', async () => {
    const f = (await store.getFmea(fmeaId))!;
    expect((await store.getRevision(f.currentRevisionId!))!).toMatchObject({ revLabel: 'A', status: 'approved' });
  });
  test('approved revisions are immutable; drafts can be edited and approved', async () => {
    const f = (await store.getFmea(fmeaId))!;
    const snap = await store.readSnapshot(f.currentRevisionId!);
    await expect(saveDraft(deps, f.currentRevisionId!, snap)).rejects.toBeInstanceOf(ValidationError);
    const draftId = await createDraft(deps, fmeaId, 'acc1');
    const d = await store.readSnapshot(draftId);
    d.risks[0].o = 7;
    await saveDraft(deps, draftId, d);
    const rev = await approveDraft(deps, draftId, 'acc1');
    expect(rev.revLabel).toBe('B');
    expect((await diff(deps, f.currentRevisionId!, draftId)).risks.changed[0].after).toMatchObject({ o: 7 });
  });
  test('saving a draft recomputes AP from the ratings', async () => {
    const draftId = await createDraft(deps, fmeaId, 'acc1');
    const d = await store.readSnapshot(draftId);
    const row = d.risks.find((r) => r.lineageId === toolWear)!;
    row.o = 6;
    await saveDraft(deps, draftId, d);
    expect((await store.readSnapshot(draftId)).risks.find((r) => r.lineageId === toolWear)!.ap).toBe('H');
  });
  test('approval recomputes AP with the current AP table', async () => {
    await store.setConfig('apRules', [{ sMin: 1, oMin: 1, dMin: 1, ap: 'H' }]);
    const draftId = await createDraft(deps, fmeaId, 'acc1');
    await approveDraft(deps, draftId, 'acc1');
    expect((await store.readSnapshot(draftId)).risks.every((r) => r.ap === 'H')).toBe(true);
  });
  test('approval publishes the revision; a failing publish does not block approval', async () => {
    const published: string[] = [];
    deps.publish = async (_f, revId) => { published.push(revId); throw new Error('graph down'); };
    const draftId = await createDraft(deps, fmeaId, 'acc1');
    await expect(approveDraft(deps, draftId, 'acc1')).resolves.toMatchObject({ status: 'approved' });
    expect(published).toEqual([draftId]);
  });
  test('draft ratings outside 1-10 are rejected', async () => {
    const draftId = await createDraft(deps, fmeaId, 'acc1');
    const d = await store.readSnapshot(draftId);
    d.risks[0].o = 0;
    await expect(saveDraft(deps, draftId, d)).rejects.toBeInstanceOf(ValidationError);
  });
});

describe('CAPA gate', () => {
  test('link sets pending; approved proposal creates Rev B, derives CP and closes the gate', async () => {
    await evidence();
    expect(await jira.getIssueProperty('CAPA-1', 'loopcloser.review')).toEqual({ status: 'pending' });
    const p = await suggest(deps, 'CAPA-1', 'panel');
    expect(p.changes).toEqual([expect.objectContaining({ kind: 'rate', o: 5, d: 5 })]);
    const rev = await approveProposal(deps, p.id, null, 'acc1', p.issueKey);
    expect(rev).toMatchObject({ revLabel: 'B', status: 'approved', sourceIssueKey: 'CAPA-1' });
    expect(await jira.getIssueProperty('CAPA-1', 'loopcloser.review')).toEqual({ status: 'done', revision: 'B' });
    expect((await store.readSnapshot(rev.id)).cp.length).toBeGreaterThan(0);
    expect((await getPanel(deps, 'CAPA-1')).proposals[0].status).toBe('approved');
  });
  test('stale proposal is a conflict and creates nothing', async () => {
    await evidence();
    const p = await suggest(deps, 'CAPA-1', 'panel');
    const old = await suggest(deps, 'CAPA-1', 'panel');
    await approveProposal(deps, p.id, null, 'acc1', p.issueKey);
    const before = (await store.listRevisions(fmeaId)).length;
    await expect(approveProposal(deps, old.id, null, 'acc1', old.issueKey)).rejects.toBeInstanceOf(ConflictError);
    expect((await store.listRevisions(fmeaId)).length).toBe(before);
  });
  test('agent drafts are range-checked; human edits are not', async () => {
    await evidence();
    await expect(draftProposal(deps, { issueKey: 'CAPA-1', fmeaId, changes: [{ kind: 'rate', riskLineageId: toolWear, o: 11, rationale: '' }] })).rejects.toBeInstanceOf(ValidationError);
    await expect(draftProposal(deps, { issueKey: 'CAPA-1', fmeaId, changes: [{ kind: 'rate', riskLineageId: toolWear, o: 4, rationale: '' }] })).rejects.toBeInstanceOf(ValidationError);
    const p = await draftProposal(deps, { issueKey: 'CAPA-1', fmeaId, changes: [{ kind: 'rate', riskLineageId: toolWear, o: 6, d: 5, rationale: 'r' }] });
    expect(p).toMatchObject({ status: 'draft', source: 'agent' });
    const rev = await approveProposal(deps, p.id, [{ kind: 'rate', riskLineageId: toolWear, o: 4, rationale: 'engineer judgment' }], 'acc1', p.issueKey);
    expect((await store.readSnapshot(rev.id)).risks.find((r) => r.lineageId === toolWear)!.o).toBe(4);
  });
  test('unlinking the last link clears a pending gate; duplicate links collapse', async () => {
    await saveEightD(deps, 'CAPA-9', { problem: '', rootCause: '', actions: '', origin: 'internal', escaped: false, kind: 'CAPA' });
    await linkIssue(deps, { issueKey: 'CAPA-9', fmeaId, riskLineageId: toolWear, source: 'manual' });
    await linkIssue(deps, { issueKey: 'CAPA-9', fmeaId, riskLineageId: toolWear, source: 'agent' });
    const links = await store.listLinksByIssue('CAPA-9');
    expect(links).toHaveLength(1);
    expect(await jira.getIssueProperty('CAPA-9', 'loopcloser.review')).toEqual({ status: 'pending' });
    await unlinkIssue(deps, links[0].id, 'CAPA-9');
    expect(await jira.getIssueProperty('CAPA-9', 'loopcloser.review')).toBeNull();
  });
  test('only CAPAs are gated; NCR evidence links never block closing', async () => {
    await linkIssue(deps, { issueKey: 'NCR-9', fmeaId, riskLineageId: toolWear, source: 'manual' });
    expect(await jira.getIssueProperty('NCR-9', 'loopcloser.review')).toBeNull();
  });
  test('marking a linked issue as CAPA later starts the gate', async () => {
    await linkIssue(deps, { issueKey: 'QC-5', fmeaId, riskLineageId: toolWear, source: 'manual' });
    await saveEightD(deps, 'QC-5', { problem: '', rootCause: '', actions: '', origin: 'customer', escaped: true, kind: 'CAPA' });
    expect(await jira.getIssueProperty('QC-5', 'loopcloser.review')).toEqual({ status: 'pending' });
    expect((await store.listLinksByIssue('QC-5'))[0]).toMatchObject({ kind: 'CAPA', origin: 'customer', escaped: true });
  });
  test('no change needed requires a reason', async () => {
    await evidence();
    await expect(markNoChange(deps, 'CAPA-1', '  ')).rejects.toBeInstanceOf(ValidationError);
    await markNoChange(deps, 'CAPA-1', 'Existing controls cover it');
    expect(await jira.getIssueProperty('CAPA-1', 'loopcloser.review')).toEqual({ status: 'done', reason: 'Existing controls cover it' });
  });
  test('suggest without links uses the best text match', async () => {
    jira.texts['CAPA-7'] = { summary: 'Bore oversize', description: 'tool wear on spindle' };
    const p = await suggest(deps, 'CAPA-7', 'panel');
    expect(p.fmeaId).toBe(fmeaId);
    expect(p.changes).toEqual([]);
  });
});

describe('review fixes', () => {
  test('ids are bound to the issue the user is on (IDOR)', async () => {
    await evidence();
    const p = await suggest(deps, 'CAPA-1', 'panel');
    await expect(approveProposal(deps, p.id, null, 'acc1', 'OTHER-1')).rejects.toBeInstanceOf(ForbiddenError);
    await expect(rejectProposal(deps, p.id, 'OTHER-1')).rejects.toBeInstanceOf(ForbiddenError);
    const [link] = await store.listLinksByIssue('CAPA-1');
    await expect(unlinkIssue(deps, link.id, 'OTHER-1')).rejects.toBeInstanceOf(ForbiddenError);
    expect(await store.listLinksByIssue('CAPA-1')).toHaveLength(1);
  });
  test('decided proposals cannot be rejected', async () => {
    await evidence();
    const p = await suggest(deps, 'CAPA-1', 'panel');
    await approveProposal(deps, p.id, null, 'acc1', 'CAPA-1');
    await expect(rejectProposal(deps, p.id, 'CAPA-1')).rejects.toBeInstanceOf(ValidationError);
  });
  test('revisions and proposals list in creation order even with random ids', async () => {
    const ids = ['z9', 'a1', 'm5', 'b2', 'y8', 'c3', 'x7', 'd4', 'w6', 'e5', 'v5', 'f6', 'u4', 'g7', 't3', 'h8', 's2', 'i9', 'r1', 'j0'];
    let i = 0;
    deps.newId = () => `${ids[i % ids.length]}-${i++}`;
    const d1 = await createDraft(deps, fmeaId, 'acc1');
    await approveDraft(deps, d1, 'acc1');
    const d2 = await createDraft(deps, fmeaId, 'acc1');
    expect((await store.listRevisions(fmeaId)).map((r) => r.revLabel)).toEqual(['A', 'B', 'C']);
    expect((await store.listRevisions(fmeaId)).at(-1)!.id).toBe(d2);
  });
  test('approval loses a race cleanly: compare-and-swap on the current revision', async () => {
    await evidence();
    const p = await suggest(deps, 'CAPA-1', 'panel');
    const before = (await store.getFmea(fmeaId))!;
    await store.setCurrentRevision(fmeaId, before.currentRevisionId, 'someone-else');
    const realGet = store.getFmea.bind(store);
    store.getFmea = async (id: string) => (id === fmeaId ? before : realGet(id)); // stale read, as in a race
    await expect(approveProposal(deps, p.id, null, 'acc1', 'CAPA-1')).rejects.toBeInstanceOf(ConflictError);
    store.getFmea = realGet;
    expect((await store.getFmea(fmeaId))!.currentRevisionId).toBe('someone-else');
    expect((await store.listRevisions(fmeaId)).filter((r) => r.sourceIssueKey === 'CAPA-1')).toEqual([]);
    expect(await jira.getIssueProperty('CAPA-1', 'loopcloser.review')).toEqual({ status: 'pending' });
  });
  test('a Jira failure after commit does not turn a successful approval into an error', async () => {
    await evidence();
    const p = await suggest(deps, 'CAPA-1', 'panel');
    jira.getResolution = async () => { throw new Error('Jira 400'); };
    await expect(approveProposal(deps, p.id, null, 'acc1', 'CAPA-1')).resolves.toMatchObject({ status: 'approved' });
  });
  test('a CAPA closed after its own FMEA revision is not stale', async () => {
    await evidence();
    const p = await suggest(deps, 'CAPA-1', 'panel');
    await approveProposal(deps, p.id, null, 'acc1', 'CAPA-1');
    jira.resolutions['CAPA-1'] = '2026-12-10T10:00:00.000+0000';
    expect((await recompute(deps, fmeaId)).some((s) => s.kind === 'STALE_AFTER_CAPA')).toBe(false);
  });
});

describe('signals', () => {
  test('recompute stores signals using Jira resolution dates', async () => {
    await evidence();
    jira.resolutions['CAPA-1'] = '2026-12-10T10:00:00.000+0000';
    const sig = await recompute(deps, fmeaId);
    expect(sig.map((s) => s.kind)).toContain('STALE_AFTER_CAPA');
    expect(await store.listSignals(fmeaId)).toEqual(sig);
  });
});
