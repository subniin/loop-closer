// Forge entry points for Rovo actions: (payload, context) → JSON result.
import { makeDeps } from '../index';
import { assertCanSeeIssue, assertRole, type Role } from '../services/permissions';
import * as a from './actions';

type Payload = Record<string, any> & { context?: unknown };
type Ctx = { principal?: { accountId?: string }; accountId?: string } | undefined;

/** Role and issue-visibility checks use the invoking user from context, never from inputs. */
function wrap(role: Role, fn: (deps: ReturnType<typeof makeDeps>, p: Payload) => Promise<unknown>) {
  return async (payload: Payload, context: Ctx) => {
    const deps = makeDeps();
    const accountId = context?.principal?.accountId ?? context?.accountId;
    try {
      if (!accountId) throw new Error('No user context');
      await assertRole(deps, accountId, role);
      if (typeof payload.issueKey === 'string') await assertCanSeeIssue(deps, payload.issueKey);
    } catch (e) {
      return { ok: false, message: (e as Error).message };
    }
    return fn(deps, payload);
  };
}

export const findCandidateRows = wrap('read', (d, p) => a.findCandidateRows(d, { issueKey: p.issueKey }));
export const getRiskEvidence = wrap('read', (d, p) => a.getRiskEvidence(d, { fmeaId: p.fmeaId, riskLineageId: p.riskLineageId }));
export const draftProposal = wrap('write', (d, p) => a.draftProposalAction(d, { issueKey: p.issueKey, fmeaId: p.fmeaId, changesJson: p.changesJson }));
export const explainSignal = wrap('read', (d, p) => a.explainSignal(d, { fmeaId: p.fmeaId, riskLineageId: p.riskLineageId, kind: p.kind }));
export const listOpenReviews = wrap('read', (d) => a.listOpenReviews(d));
