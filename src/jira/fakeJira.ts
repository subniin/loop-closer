import type { JiraClient } from './jiraClient';

/** In-memory JiraClient for tests. */
export class FakeJira implements JiraClient {
  props = new Map<string, unknown>();
  texts: Record<string, { summary: string; description: string }> = {};
  resolutions: Record<string, string | null> = {};
  groups: Record<string, string[]> = {};
  hidden = new Set<string>();

  async getIssueProperty<T>(key: string, prop: string) { return (this.props.has(`${key}|${prop}`) ? structuredClone(this.props.get(`${key}|${prop}`)) : null) as T | null; }
  async setIssueProperty(key: string, prop: string, value: unknown) { this.props.set(`${key}|${prop}`, structuredClone(value)); }
  async deleteIssueProperty(key: string, prop: string) { this.props.delete(`${key}|${prop}`); }
  async getIssueText(key: string) { return this.texts[key] ?? { summary: key, description: '' }; }
  async getResolution(keys: string[]) { return Object.fromEntries(keys.map((k) => [k, this.resolutions[k] ?? null])); }
  async userGroups(accountId: string) { return this.groups[accountId] ?? []; }
  async userCanView(key: string) { return !this.hidden.has(key); }
  /** Supports only `loopCloserStatus = <value>`. */
  async searchKeys(jql: string) {
    const want = /loopCloserStatus = (\w+)/.exec(jql)?.[1];
    return [...this.props.entries()].filter(([k, v]) => k.endsWith('|loopcloser.review') && (v as { status: string }).status === want).map(([k]) => k.split('|')[0]);
  }
}
