import { computeAp, EXAMPLE_AP_RULES } from '../domain/ap';
import { deriveControlPlan } from '../domain/controlPlan';
import { importFmeaCsv } from '../domain/csv';
import { diffSnapshots } from '../domain/diff';
import { nextRevLabel } from '../domain/revLabel';
import { cloneSnapshot } from '../domain/snapshot';
import type { ApRule, Fmea, Revision, Snapshot } from '../domain/types';
import type { Deps } from './deps';
import { ConflictError, ValidationError } from './errors';

export const apRules = (deps: Deps) => deps.store.getConfig<ApRule[]>('apRules', EXAMPLE_AP_RULES);

export async function mustFmea(deps: Deps, id: string): Promise<Fmea> {
  const f = await deps.store.getFmea(id);
  if (!f) throw new ValidationError([`FMEA ${id} not found`]);
  return f;
}
export async function mustRevision(deps: Deps, id: string): Promise<Revision> {
  const r = await deps.store.getRevision(id);
  if (!r) throw new ValidationError([`Revision ${id} not found`]);
  return r;
}

/** Label of the FMEA's current revision, or null before the first approval. */
async function currentLabel(deps: Deps, f: Fmea): Promise<string | null> {
  return f.currentRevisionId ? (await mustRevision(deps, f.currentRevisionId)).revLabel : null;
}

export async function importCsv(deps: Deps, input: { title: string; csvText: string; projectKey: string | null; accountId: string }) {
  const { type, snapshot, warnings } = importFmeaCsv(input.csvText, input.title, await apRules(deps), deps.newId);
  const fmeaId = deps.newId();
  const revisionId = deps.newId();
  await deps.store.createFmea({ id: fmeaId, type, title: input.title, scope: '', ownerAccountId: input.accountId, currentRevisionId: null, projectKey: input.projectKey });
  await deps.store.createRevision({ id: revisionId, fmeaId, revLabel: 'A', status: 'draft', baseRevisionId: null, createdBy: input.accountId, approvedBy: null, approvedAt: null, sourceIssueKey: null, createdAt: deps.now().toISOString() });
  await deps.store.writeSnapshot(revisionId, snapshot);
  return { fmeaId, revisionId, warnings };
}

/** New draft cloned from the current approved revision. */
export async function createDraft(deps: Deps, fmeaId: string, accountId: string): Promise<string> {
  const f = await mustFmea(deps, fmeaId);
  if (!f.currentRevisionId) throw new ValidationError(['Approve the first revision before creating a draft']);
  const id = deps.newId();
  const snap = cloneSnapshot(await deps.store.readSnapshot(f.currentRevisionId), deps.newId);
  await deps.store.createRevision({ id, fmeaId, revLabel: nextRevLabel(await currentLabel(deps, f)), status: 'draft', baseRevisionId: f.currentRevisionId, createdBy: accountId, approvedBy: null, approvedAt: null, sourceIssueKey: null, createdAt: deps.now().toISOString() });
  await deps.store.writeSnapshot(id, snap);
  return id;
}

const rated = (n: number) => Number.isInteger(n) && n >= 1 && n <= 10;

export async function saveDraft(deps: Deps, revisionId: string, s: Snapshot): Promise<void> {
  const rev = await mustRevision(deps, revisionId);
  if (rev.status !== 'draft') throw new ValidationError(['Approved revisions cannot be changed; create a new draft']);
  const bad = s.risks.filter((r) => !rated(r.s) || !rated(r.o) || !rated(r.d));
  if (bad.length) throw new ValidationError(bad.map((r) => `Ratings must be integers 1-10 (row ${r.lineageId})`));
  const rules = await apRules(deps);
  await deps.store.writeSnapshot(revisionId, { ...s, risks: s.risks.map((r) => ({ ...r, ap: computeAp(r.s, r.o, r.d, rules) })) });
}

/**
 * Store a snapshot as the FMEA's new approved current revision (control plan re-derived for PFMEA).
 * The switch of the current revision is a compare-and-swap, so two concurrent approvals cannot both win.
 */
export async function commitRevision(deps: Deps, f: Fmea, rev: Revision, s: Snapshot, accountId: string): Promise<Revision> {
  const rules = await apRules(deps);
  const rated: Snapshot = { ...s, risks: s.risks.map((r) => ({ ...r, ap: computeAp(r.s, r.o, r.d, rules) })) };
  const final = f.type === 'P' ? { ...rated, cp: deriveControlPlan(rated, deps.newId) } : rated;
  const isNew = !(await deps.store.getRevision(rev.id));
  if (isNew) await deps.store.createRevision({ ...rev, status: 'draft' });
  await deps.store.writeSnapshot(rev.id, final);
  if (!(await deps.store.setCurrentRevision(f.id, f.currentRevisionId, rev.id))) {
    if (isNew) await deps.store.deleteRevision(rev.id);
    throw new ConflictError('This FMEA changed while you were approving. Reload and try again.');
  }
  const approved: Revision = { ...rev, status: 'approved', approvedBy: accountId, approvedAt: deps.now().toISOString() };
  await deps.store.updateRevision(rev.id, approved);
  // Search indexing must never undo or block an approval.
  if (deps.publish) await deps.publish(f.id, rev.id).catch((e) => console.error('publish failed', e));
  return approved;
}

export async function approveDraft(deps: Deps, revisionId: string, accountId: string): Promise<Revision> {
  const rev = await mustRevision(deps, revisionId);
  if (rev.status !== 'draft') throw new ValidationError(['Revision is already approved']);
  const f = await mustFmea(deps, rev.fmeaId);
  if (rev.baseRevisionId !== f.currentRevisionId) throw new ConflictError('This FMEA changed since the draft was created. Create a new draft.');
  return commitRevision(deps, f, rev, await deps.store.readSnapshot(revisionId), accountId);
}

export async function diff(deps: Deps, fromRevisionId: string, toRevisionId: string) {
  return diffSnapshots(await deps.store.readSnapshot(fromRevisionId), await deps.store.readSnapshot(toRevisionId));
}
