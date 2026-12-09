import api, { getAppContext, route } from '@forge/api';
import { graph } from '@forge/teamwork-graph';
import type { Store } from '../store/store';
import { DEFAULT_ROLES, type Roles } from '../services/permissions';
import { buildRiskDocuments, removedRowIds } from './documents';

const CONNECTION_KEY = 'twgConnectionId';

/** graph:connector lifecycle: remember the connection the admin created in Atlassian Administration. */
export async function onConnectionChange(store: Store, event: { action: 'CREATED' | 'UPDATED' | 'DELETED'; connectionId: string }) {
  await store.setConfig(CONNECTION_KEY, event.action === 'DELETED' ? null : event.connectionId);
}

/** URL of the Loop Closer global page on this site; Teamwork Graph objects link back to it. */
async function appUrl(): Promise<string> {
  const res = await api.asApp().requestJira(route`/rest/api/3/serverInfo`);
  const { baseUrl } = (await res.json()) as { baseUrl: string };
  const ctx = getAppContext();
  const id = (ari: unknown) => String(ari).split('/').pop();
  return `${baseUrl}/jira/apps/${id(ctx.appAri)}/${id(ctx.environmentAri)}`;
}

/** Push an approved revision's risk rows into Teamwork Graph. No-op until an admin connects the connector. */
export async function publishRevision(store: Store, fmeaId: string, revisionId: string): Promise<void> {
  const connectionId = await store.getConfig<string | null>(CONNECTION_KEY, null);
  if (!connectionId) return;
  // Indexed rows are visible to the whole site; when FMEA reading is restricted to groups, do not index.
  if ((await store.getConfig<Roles>('roles', DEFAULT_ROLES)).read.length) return;
  const [fmea, rev] = await Promise.all([store.getFmea(fmeaId), store.getRevision(revisionId)]);
  if (!fmea || !rev) return;
  const snap = await store.readSnapshot(revisionId);
  const docs = buildRiskDocuments(fmea, rev, snap, await appUrl(), Date.now());
  for (let i = 0; i < docs.length; i += 100) {
    const res = await graph.setObjects({ objects: docs.slice(i, i + 100), connectionId });
    if (!res.success) console.error('Teamwork Graph rejected objects', JSON.stringify(res).slice(0, 2000));
  }
  if (rev.baseRevisionId) {
    const gone = removedRowIds(fmeaId, await store.readSnapshot(rev.baseRevisionId), snap);
    for (let i = 0; i < gone.length; i += 100) {
      await graph.deleteObjectsByExternalId({ objectType: 'atlassian:document', externalIds: gone.slice(i, i + 100), connectionId });
    }
  }
}
