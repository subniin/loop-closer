import api, { route } from '@forge/api';

export interface JiraClient {
  getIssueProperty<T>(key: string, prop: string): Promise<T | null>;
  setIssueProperty(key: string, prop: string, value: unknown): Promise<void>;
  deleteIssueProperty(key: string, prop: string): Promise<void>;
  getIssueText(key: string): Promise<{ summary: string; description: string }>;
  /** resolutiondate per key, or null while unresolved. */
  getResolution(keys: string[]): Promise<Record<string, string | null>>;
  userGroups(accountId: string): Promise<string[]>;
  /** Whether the calling user may browse the issue (checked as the user). */
  userCanView(key: string): Promise<boolean>;
  /** Issue keys matching JQL, searched as the calling user. */
  searchKeys(jql: string): Promise<string[]>;
}

/** Flatten Atlassian Document Format to plain text. */
export function adfText(node: unknown): string {
  if (!node || typeof node !== 'object') return '';
  const n = node as { text?: string; content?: unknown[] };
  return (n.text ?? '') + (n.content ?? []).map(adfText).join(' ');
}

/** Jira REST client running as the app. Callers check user permissions first. */
export class ForgeJiraClient implements JiraClient {
  async getIssueProperty<T>(key: string, prop: string): Promise<T | null> {
    const res = await api.asApp().requestJira(route`/rest/api/3/issue/${key}/properties/${prop}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Jira ${res.status} reading ${prop} on ${key}`);
    return ((await res.json()) as { value: T }).value;
  }
  async setIssueProperty(key: string, prop: string, value: unknown) {
    const res = await api.asApp().requestJira(route`/rest/api/3/issue/${key}/properties/${prop}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) });
    if (!res.ok) throw new Error(`Jira ${res.status} writing ${prop} on ${key}`);
  }
  async deleteIssueProperty(key: string, prop: string) {
    const res = await api.asApp().requestJira(route`/rest/api/3/issue/${key}/properties/${prop}`, { method: 'DELETE' });
    if (!res.ok && res.status !== 404) throw new Error(`Jira ${res.status} deleting ${prop} on ${key}`);
  }
  async getIssueText(key: string) {
    const res = await api.asApp().requestJira(route`/rest/api/3/issue/${key}?fields=summary,description`);
    if (!res.ok) throw new Error(`Jira ${res.status} reading ${key}`);
    const { fields } = (await res.json()) as { fields: { summary: string; description: unknown } };
    return { summary: fields.summary, description: adfText(fields.description).replace(/\s+/g, ' ').trim() };
  }
  /** Bulk fetch tolerates deleted or moved keys (they are reported, not fatal). */
  async getResolution(keys: string[]) {
    const out: Record<string, string | null> = {};
    for (let i = 0; i < keys.length; i += 100) {
      const res = await api.asApp().requestJira(route`/rest/api/3/issue/bulkfetch`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ issueIdsOrKeys: keys.slice(i, i + 100), fields: ['resolutiondate'] }),
      });
      if (!res.ok) throw new Error(`Jira ${res.status} reading resolutions`);
      const { issues } = (await res.json()) as { issues: { key: string; fields: { resolutiondate: string | null } }[] };
      for (const issue of issues) out[issue.key] = issue.fields.resolutiondate;
    }
    return out;
  }
  async userGroups(accountId: string) {
    const res = await api.asApp().requestJira(route`/rest/api/3/user/groups?accountId=${accountId}`);
    if (!res.ok) throw new Error(`Jira ${res.status} reading groups`);
    return ((await res.json()) as { name: string }[]).map((g) => g.name);
  }
  async userCanView(key: string) {
    const res = await api.asUser().requestJira(route`/rest/api/3/issue/${key}?fields=summary`);
    return res.ok;
  }
  async searchKeys(jql: string) {
    const res = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jql, fields: ['summary'], maxResults: 100 }),
    });
    if (!res.ok) throw new Error(`Jira ${res.status} searching`);
    return ((await res.json()) as { issues: { key: string }[] }).issues.map((i) => i.key);
  }
}
