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
