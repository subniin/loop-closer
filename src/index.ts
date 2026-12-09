import Resolver from '@forge/resolver';
import { randomUUID } from 'node:crypto';
import { EXAMPLE_AP_LABEL, EXAMPLE_AP_RULES } from './domain/ap';
import { candidateRows, rankCandidates } from './domain/mapping';
import { DEFAULT_SIGNAL_CONFIG, type Snapshot } from './domain/types';
import { ForgeJiraClient } from './jira/jiraClient';
import * as capa from './services/capaService';
import type { Deps } from './services/deps';
import * as fmea from './services/fmeaService';
import { assertCanSeeIssue, assertRole, DEFAULT_ROLES, redactSignals, type Role } from './services/permissions';
import { recompute } from './services/signalService';
import { SqlStore } from './store/sqlStore';
import { onConnectionChange as twgOnConnectionChange, publishRevision } from './twg/connector';
import { SAMPLE_PFMEA_CSV, SAMPLE_TITLE } from './demo/sample';

export const makeDeps = (): Deps => {
  const store = new SqlStore();
  return { store, jira: new ForgeJiraClient(), newId: randomUUID, now: () => new Date(), publish: (fmeaId, revisionId) => publishRevision(store, fmeaId, revisionId) };
};

/** graph:connector datasource callback. */
export const onConnectionChange = (event: { action: 'CREATED' | 'UPDATED' | 'DELETED'; connectionId: string }) => twgOnConnectionChange(new SqlStore(), event);

const CONFIG_KEYS = ['apRules', 'signalConfig', 'roles'] as const;

const resolver = new Resolver();

/** Issue-scoped calls must name the issue; its visibility was checked in define(). */
const requireIssue = (p: Record<string, any>): string => {
  if (typeof p.issueKey !== 'string' || !p.issueKey) throw Object.assign(new Error('issueKey is required'), { type: 'validation' });
  return p.issueKey;
};

/** Register a resolver with a role check; errors come back as { error } so the UI can show them. */
function define(key: string, role: Role, fn: (deps: Deps, p: Record<string, any>, accountId: string) => Promise<unknown>) {
  resolver.define(key, async (req) => {
    const deps = makeDeps();
    const accountId = req.context.accountId as string;
    const payload = { ...((req.payload ?? {}) as Record<string, any>) };
    // In the issue panel the issue comes from Jira's context, not from the caller.
    const ctxIssue = (req.context as { extension?: { issue?: { key?: string } } }).extension?.issue?.key;
    if (ctxIssue) payload.issueKey = ctxIssue;
    try {
      await assertRole(deps, accountId, role);
      if (typeof payload.issueKey === 'string') await assertCanSeeIssue(deps, payload.issueKey);
      return { data: await fn(deps, payload, accountId) };
    } catch (e) {
      const err = e as Error & { type?: string; errors?: string[] };
      if (!err.type) console.error(key, err);
      return { error: { type: err.type ?? 'internal', message: err.message, errors: err.errors } };
    }
  });
}

// FMEA documents
define('listFmeas', 'read', async (d) => {
  const list = await d.store.listFmeas();
  return Promise.all(list.map(async (f) => ({ ...f, revisions: await d.store.listRevisions(f.id) })));
});
define('getRevision', 'read', async (d, p) => ({ revision: await fmea.mustRevision(d, p.revisionId), snapshot: await d.store.readSnapshot(p.revisionId) }));
define('listRevisions', 'read', (d, p) => d.store.listRevisions(p.fmeaId));
define('importCsv', 'write', (d, p, acc) => fmea.importCsv(d, { title: p.title, csvText: p.csvText, projectKey: p.projectKey ?? null, accountId: acc }));
define('loadSample', 'write', (d, _p, acc) => fmea.importCsv(d, { title: SAMPLE_TITLE, csvText: SAMPLE_PFMEA_CSV, projectKey: null, accountId: acc }));
define('createDraft', 'write', (d, p, acc) => fmea.createDraft(d, p.fmeaId, acc));
define('saveDraft', 'write', (d, p) => fmea.saveDraft(d, p.revisionId, p.snapshot as Snapshot));
define('approveDraft', 'approve', async (d, p, acc) => {
  const rev = await fmea.approveDraft(d, p.revisionId, acc);
  await capa.recomputeQuietly(d, rev.fmeaId);
  return rev;
});
define('diff', 'read', (d, p) => fmea.diff(d, p.fromRevisionId, p.toRevisionId));

// CAPA panel
define('getPanel', 'read', (d, p) => capa.getPanel(d, p.issueKey));
define('saveEightD', 'write', (d, p) => capa.saveEightD(d, p.issueKey, p.eightD));
define('linkIssue', 'write', async (d, p) => {
  const link = await capa.linkIssue(d, { issueKey: requireIssue(p), fmeaId: p.fmeaId, riskLineageId: p.riskLineageId, source: 'manual' });
  await capa.recomputeQuietly(d, p.fmeaId);
  return link;
});
define('unlinkIssue', 'write', (d, p) => capa.unlinkIssue(d, p.linkId, requireIssue(p)));
define('suggest', 'write', (d, p) => capa.suggest(d, p.issueKey, 'panel'));
define('approveProposal', 'approve', (d, p, acc) => capa.approveProposal(d, p.proposalId, p.edits ?? null, acc, requireIssue(p)));
define('rejectProposal', 'approve', (d, p) => capa.rejectProposal(d, p.proposalId, requireIssue(p)));
define('markNoChange', 'approve', (d, p) => capa.markNoChange(d, p.issueKey, p.reason ?? ''));
define('getCandidates', 'read', async (d, p) => {
  const f = await fmea.mustFmea(d, p.fmeaId);
  if (!f.currentRevisionId) return [];
  const { summary, description } = await d.jira.getIssueText(p.issueKey);
  const rows = candidateRows(await d.store.readSnapshot(f.currentRevisionId));
  const ranked = rankCandidates(`${summary} ${description}`, rows, 10);
  return ranked.map((r) => ({ ...rows.find((x) => x.riskLineageId === r.riskLineageId)!, score: r.score }));
});

// Dashboard and settings
define('getDashboard', 'read', async (d, p) => {
  const ids = p.fmeaId ? [p.fmeaId as string] : (await d.store.listFmeas()).map((f) => f.id);
  for (const id of ids) await capa.recomputeQuietly(d, id);
  return redactSignals(d, await d.store.listSignals(p.fmeaId));
});
define('publishAll', 'approve', async (d) => {
  for (const f of await d.store.listFmeas()) if (f.currentRevisionId) await d.publish?.(f.id, f.currentRevisionId);
  return { connected: !!(await d.store.getConfig<string | null>('twgConnectionId', null)) };
});
define('getConfig', 'read', async (d) => ({
  apRules: await d.store.getConfig('apRules', EXAMPLE_AP_RULES),
  apLabel: EXAMPLE_AP_LABEL,
  signalConfig: await d.store.getConfig('signalConfig', DEFAULT_SIGNAL_CONFIG),
  roles: await d.store.getConfig('roles', DEFAULT_ROLES),
}));
define('saveConfig', 'approve', async (d, p) => {
  if (!CONFIG_KEYS.includes(p.key)) throw Object.assign(new Error(`Unknown config key ${p.key}`), { type: 'validation' });
  await d.store.setConfig(p.key, p.value);
});

export const handler = resolver.getDefinitions();
