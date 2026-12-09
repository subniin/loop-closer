import type { Signal } from '../domain/types';
import type { Deps } from './deps';
import { ForbiddenError } from './errors';

export type Role = 'read' | 'write' | 'approve';
export type Roles = Record<Role, string[]>;
export const DEFAULT_ROLES: Roles = { read: [], write: [], approve: [] };

const isAdmin = (groups: string[]) => groups.some((g) => g === 'site-admins' || g.startsWith('jira-admins'));

/** Role check against configured Jira groups. An empty group list lets every licensed user in. */
export async function assertRole(deps: Deps, accountId: string, role: Role): Promise<void> {
  const allowed = (await deps.store.getConfig<Roles>('roles', DEFAULT_ROLES))[role] ?? [];
  if (!allowed.length) return;
  const groups = await deps.jira.userGroups(accountId);
  if (isAdmin(groups) || groups.some((g) => allowed.includes(g))) return;
  throw new ForbiddenError(`You need to be in one of these groups: ${allowed.join(', ')}`);
}

/** The app reads Jira as itself, so check the user can see the issue first. */
export async function assertCanSeeIssue(deps: Deps, issueKey: string): Promise<void> {
  if (!(await deps.jira.userCanView(issueKey))) throw new ForbiddenError(`You cannot view ${issueKey}`);
}

/** Signals may name issues; drop the ones this user cannot see and only say how many were hidden. */
export async function redactSignals(deps: Deps, signals: Signal[]): Promise<Signal[]> {
  const seen = new Map<string, boolean>();
  const can = async (k: string) => { if (!seen.has(k)) seen.set(k, await deps.jira.userCanView(k)); return seen.get(k)!; };
  const out: Signal[] = [];
  for (const s of signals) {
    const d = { ...s.detail };
    if (Array.isArray(d.issueKeys)) {
      const keys = d.issueKeys as string[];
      const ok: string[] = [];
      for (const k of keys) if (await can(k)) ok.push(k);
      d.issueKeys = ok;
      if (ok.length < keys.length) d.hiddenIssues = keys.length - ok.length;
    }
    if (typeof d.issueKey === 'string' && !(await can(d.issueKey))) { d.issueKey = null; d.hiddenIssues = 1; }
    out.push({ ...s, detail: d });
  }
  return out;
}
