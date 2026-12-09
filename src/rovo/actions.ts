import { candidateRows, rankCandidates } from '../domain/mapping';
import { allowedRange, recentCount } from '../domain/ranges';
import type { ProposalChange, SignalKind } from '../domain/types';
import { draftProposal } from '../services/capaService';
import type { Deps } from '../services/deps';
import { mustFmea } from '../services/fmeaService';
import { redactSignals } from '../services/permissions';
import { recompute, signalConfig } from '../services/signalService';

// Rovo action handlers. They never throw: Rovo relays { ok: false, message } to the user.
type Result = { ok: true; [k: string]: unknown } | { ok: false; message: string };

async function safe(fn: () => Promise<Record<string, unknown>>): Promise<Result> {
  try { return { ok: true, ...(await fn()) }; } catch (e) {
    const err = e as Error & { errors?: string[] };
    return { ok: false, message: err.errors?.join('; ') ?? err.message };
  }
}

export const findCandidateRows = (deps: Deps, p: { issueKey: string }) => safe(async () => {
  const { summary, description } = await deps.jira.getIssueText(p.issueKey);
  const issueText = `${summary} ${description}`.trim();
  const candidates = [];
  for (const f of await deps.store.listFmeas()) {
    if (!f.currentRevisionId) continue;
    const snap = await deps.store.readSnapshot(f.currentRevisionId);
    const rows = candidateRows(snap);
    for (const r of rankCandidates(issueText, rows, 10)) {
      const row = rows.find((x) => x.riskLineageId === r.riskLineageId)!;
      const risk = snap.risks.find((x) => x.lineageId === r.riskLineageId)!;
      candidates.push({ fmeaId: f.id, fmeaTitle: f.title, ...row, s: risk.s, o: risk.o, d: risk.d, prevention: risk.prevention, detection: risk.detection, score: Math.round(r.score * 100) / 100 });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return { issueText, candidates: candidates.slice(0, 10) };
});

export const getRiskEvidence = (deps: Deps, p: { fmeaId: string; riskLineageId: string }) => safe(async () => {
  const f = await mustFmea(deps, p.fmeaId);
  const snap = await deps.store.readSnapshot(f.currentRevisionId!);
  const risk = snap.risks.find((r) => r.lineageId === p.riskLineageId);
  if (!risk) throw new Error(`Row ${p.riskLineageId} is not in ${f.title}`);
  const links = await deps.store.listLinksByFmea(f.id);
  const cfg = await signalConfig(deps);
  const now = deps.now();
  const mine = links.filter((l) => l.riskLineageId === risk.lineageId);
  const visible = [];
  for (const l of mine) if (await deps.jira.userCanView(l.issueKey)) visible.push(l);
  return {
    current: { s: risk.s, o: risk.o, d: risk.d, ap: risk.ap, prevention: risk.prevention, detection: risk.detection },
    recentCount: recentCount(links, risk.lineageId, now, cfg),
    windowDays: cfg.windowDays,
    links: visible.map(({ issueKey, kind, origin, escaped, occurredAt }) => ({ issueKey, kind, origin, escaped, occurredAt })),
    hiddenIssues: mine.length - visible.length,
    allowedRange: allowedRange(risk, links, now, cfg),
    signals: await redactSignals(deps, (await recompute(deps, f.id, now)).filter((s) => s.riskLineageId === risk.lineageId)),
  };
});

const KINDS = new Set(['rate', 'addControl', 'addCause']);

export const draftProposalAction = (deps: Deps, p: { issueKey: string; fmeaId: string; changesJson: string }) => safe(async () => {
  let changes: unknown;
  try { changes = JSON.parse(p.changesJson); } catch { throw new Error('changesJson must be a JSON array of changes'); }
  if (!Array.isArray(changes) || !changes.every((c) => c && typeof c === 'object' && KINDS.has((c as { kind: string }).kind))) {
    throw new Error('Each change needs kind "rate", "addControl" or "addCause"');
  }
  const proposal = await draftProposal(deps, { issueKey: p.issueKey, fmeaId: p.fmeaId, changes: changes as ProposalChange[] });
  return { proposalId: proposal.id, message: 'Draft saved. An engineer must approve it in the Loop Closer panel.' };
});

export const explainSignal = (deps: Deps, p: { fmeaId: string; riskLineageId: string; kind: string }) => safe(async () => {
  const signal = (await recompute(deps, p.fmeaId)).find((s) => s.riskLineageId === p.riskLineageId && s.kind === (p.kind as SignalKind));
  if (!signal) throw new Error(`No ${p.kind} signal on that row right now`);
  return { signal: (await redactSignals(deps, [signal]))[0] };
});

export const listOpenReviews = (deps: Deps) => safe(async () => ({ issues: await deps.jira.searchKeys('loopCloserStatus = pending') }));
