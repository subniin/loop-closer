import type { IdGen } from '../domain/types';
import type { JiraClient } from '../jira/jiraClient';
import type { Store } from '../store/store';

export type Deps = { store: Store; jira: JiraClient; newId: IdGen; now: () => Date };
