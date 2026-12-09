import { buildSuggestion, candidateRows, rankCandidates } from '../domain/mapping';
import { validateChanges } from '../domain/ranges';
import { nextRevLabel } from '../domain/revLabel';
import { applyProposal, cloneSnapshot } from '../domain/snapshot';
import type { LinkedIssue, Proposal, ProposalChange, Revision } from '../domain/types';
import type { Deps } from './deps';
import { ConflictError, ForbiddenError, ValidationError } from './errors';
import { apRules, commitRevision, mustFmea, mustRevision } from './fmeaService';
import { recompute, signalConfig } from './signalService';
export { recomputeQuietly };

export const REVIEW_PROP = 'loopcloser.review';
export const EIGHT_D_PROP = 'loopcloser.8d';

export interface EightD { problem: string; rootCause: string; actions: string; origin: LinkedIssue['origin']; escaped: boolean; kind: LinkedIssue['kind'] }
export interface ReviewState { status: 'pending' | 'done'; revision?: string; reason?: string }

export async function getPanel(deps: Deps, issueKey: string) {
  return {
    eightD: await deps.jira.getIssueProperty<EightD>(issueKey, EIGHT_D_PROP),
    review: await deps.jira.getIssueProperty<ReviewState>(issueKey, REVIEW_PROP),
    links: await deps.store.listLinksByIssue(issueKey),
    proposals: await deps.store.listProposalsByIssue(issueKey),
  };
}

/** A linked CAPA must get its FMEA review before it can close; NCRs and complaints are evidence only. */
async function startGateIfCapa(deps: Deps, issueKey: string, kind: LinkedIssue['kind']): Promise<void> {
  if (kind !== 'CAPA') return;
  if (!(await deps.store.listLinksByIssue(issueKey)).length) return;
  if (await deps.jira.getIssueProperty<ReviewState>(issueKey, REVIEW_PROP)) return;
  await deps.jira.setIssueProperty(issueKey, REVIEW_PROP, { status: 'pending' });
}

/** Save the 8D summary and copy its evidence fields onto this issue's links. */
export async function saveEightD(deps: Deps, issueKey: string, e: EightD): Promise<void> {
  await deps.jira.setIssueProperty(issueKey, EIGHT_D_PROP, e);
  for (const l of await deps.store.listLinksByIssue(issueKey)) {
    await deps.store.upsertLink({ ...l, kind: e.kind, origin: e.origin, escaped: e.escaped });
  }
  await startGateIfCapa(deps, issueKey, e.kind);
}

/** Link an issue to a risk row. A CAPA's first link puts its FMEA review into "pending". */
export async function linkIssue(deps: Deps, input: { issueKey: string; fmeaId: string; riskLineageId: string; source: LinkedIssue['linkSource'] }): Promise<LinkedIssue> {
  await mustFmea(deps, input.fmeaId);
  const e = await deps.jira.getIssueProperty<EightD>(input.issueKey, EIGHT_D_PROP);
  const link = await deps.store.upsertLink({
    id: deps.newId(), issueKey: input.issueKey, fmeaId: input.fmeaId, riskLineageId: input.riskLineageId,
    kind: e?.kind ?? 'NCR', origin: e?.origin ?? 'internal', escaped: e?.escaped ?? false,
    occurredAt: deps.now().toISOString(), linkSource: input.source, confirmed: input.source === 'manual', closedAt: null,
  });
  await startGateIfCapa(deps, input.issueKey, link.kind);
  return link;
}

/** Remove a link of this issue; if it was the last one and review is still pending, release the gate. */
export async function unlinkIssue(deps: Deps, linkId: string, issueKey: string): Promise<void> {
  const link = await deps.store.getLink(linkId);
  if (!link) return;
  if (link.issueKey !== issueKey) throw new ForbiddenError('That link belongs to another issue');
  await deps.store.deleteLink(linkId);
  const left = await deps.store.listLinksByIssue(link.issueKey);
  const review = await deps.jira.getIssueProperty<ReviewState>(link.issueKey, REVIEW_PROP);
  if (!left.length && review?.status === 'pending') await deps.jira.deleteIssueProperty(link.issueKey, REVIEW_PROP);
}

/** Recalculate signals without letting a Jira hiccup turn a committed change into an error. */
async function recomputeQuietly(deps: Deps, fmeaId: string) {
  await recompute(deps, fmeaId).catch((e) => console.error('recompute failed', e));
}

async function mustOwnProposal(deps: Deps, proposalId: string, issueKey: string): Promise<Proposal> {
  const p = await deps.store.getProposal(proposalId);
  if (!p) throw new ValidationError([`Proposal ${proposalId} not found`]);
  if (p.issueKey !== issueKey) throw new ForbiddenError('That proposal belongs to another issue');
  if (p.status !== 'draft') throw new ValidationError(['Proposal was already decided']);
  return p;
}

/** Rule-based proposal for an issue (the no-Rovo path). */
export async function suggest(deps: Deps, issueKey: string, source: Proposal['source']): Promise<Proposal> {
  const links = await deps.store.listLinksByIssue(issueKey);
  let fmeaId: string;
  let rows: string[];
  if (links.length) {
    fmeaId = links[0].fmeaId;
    rows = links.filter((l) => l.fmeaId === fmeaId).map((l) => l.riskLineageId);
  } else {
    const { summary, description } = await deps.jira.getIssueText(issueKey);
    let best: { fmeaId: string; riskLineageId: string; score: number } | null = null;
    for (const f of await deps.store.listFmeas()) {
      if (!f.currentRevisionId) continue;
      const [top] = rankCandidates(`${summary} ${description}`, candidateRows(await deps.store.readSnapshot(f.currentRevisionId)), 1);
      if (top && (!best || top.score > best.score)) best = { fmeaId: f.id, ...top };
    }
    if (!best) throw new ValidationError(['No FMEA row matches this issue. Link a row first.']);
    fmeaId = best.fmeaId;
    rows = [best.riskLineageId];
  }
  const f = await mustFmea(deps, fmeaId);
  const snap = await deps.store.readSnapshot(f.currentRevisionId!);
  const changes = buildSuggestion(snap, rows, await deps.store.listLinksByFmea(fmeaId), deps.now(), await signalConfig(deps));
  const p: Proposal = { id: deps.newId(), issueKey, fmeaId, baseRevisionId: f.currentRevisionId!, changes, status: 'draft', source, createdAt: deps.now().toISOString() };
  await deps.store.saveProposal(p);
  return p;
}

/** Agent path: ratings must stay inside the evidence-based range. Saves a draft only. */
export async function draftProposal(deps: Deps, input: { issueKey: string; fmeaId: string; changes: ProposalChange[] }): Promise<Proposal> {
  const f = await mustFmea(deps, input.fmeaId);
  if (!f.currentRevisionId) throw new ValidationError(['FMEA has no approved revision']);
  const snap = await deps.store.readSnapshot(f.currentRevisionId);
  const errors = validateChanges(input.changes, snap, await deps.store.listLinksByFmea(f.id), deps.now(), await signalConfig(deps), true);
  if (errors.length) throw new ValidationError(errors);
  const p: Proposal = { id: deps.newId(), issueKey: input.issueKey, fmeaId: f.id, baseRevisionId: f.currentRevisionId, changes: input.changes, status: 'draft', source: 'agent', createdAt: deps.now().toISOString() };
  await deps.store.saveProposal(p);
  return p;
}

/** Human approval: creates the next FMEA revision, re-derives the control plan, closes the gate. */
export async function approveProposal(deps: Deps, proposalId: string, edits: ProposalChange[] | null, accountId: string, issueKey: string): Promise<Revision> {
  const p = await mustOwnProposal(deps, proposalId, issueKey);
  const f = await mustFmea(deps, p.fmeaId);
  if (p.baseRevisionId !== f.currentRevisionId) throw new ConflictError('This FMEA changed since the proposal was made. Click Suggest revision again.');
  const changes = edits ?? p.changes;
  const base = await deps.store.readSnapshot(p.baseRevisionId);
  const errors = validateChanges(changes, base, await deps.store.listLinksByFmea(f.id), deps.now(), await signalConfig(deps), p.source === 'agent' && edits === null);
  if (errors.length) throw new ValidationError(errors);
  const next = applyProposal(cloneSnapshot(base, deps.newId), changes, await apRules(deps), deps.newId);
  const label = nextRevLabel((await mustRevision(deps, p.baseRevisionId)).revLabel);
  const rev = await commitRevision(deps, f, {
    id: deps.newId(), fmeaId: f.id, revLabel: label, status: 'draft', baseRevisionId: p.baseRevisionId,
    createdBy: accountId, approvedBy: null, approvedAt: null, sourceIssueKey: p.issueKey, createdAt: deps.now().toISOString(),
  }, next, accountId);
  await deps.store.updateProposal(p.id, { status: 'approved', changes });
  await deps.jira.setIssueProperty(p.issueKey, REVIEW_PROP, { status: 'done', revision: label });
  await recomputeQuietly(deps, f.id);
  return rev;
}

export async function rejectProposal(deps: Deps, proposalId: string, issueKey: string): Promise<void> {
  await mustOwnProposal(deps, proposalId, issueKey);
  await deps.store.updateProposal(proposalId, { status: 'rejected' });
}

export async function markNoChange(deps: Deps, issueKey: string, reason: string): Promise<void> {
  if (!reason.trim()) throw new ValidationError(['Reason is required']);
  await deps.jira.setIssueProperty(issueKey, REVIEW_PROP, { status: 'done', reason: reason.trim() });
}
