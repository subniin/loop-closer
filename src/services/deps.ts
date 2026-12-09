import type { IdGen } from '../domain/types';
import type { JiraClient } from '../jira/jiraClient';
import type { Store } from '../store/store';

/** publish: optional side channel (Teamwork Graph) told about each approved revision. */
export type Deps = { store: Store; jira: JiraClient; newId: IdGen; now: () => Date; publish?: (fmeaId: string, revisionId: string) => Promise<void> };
