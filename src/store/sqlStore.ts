import { sql } from '@forge/sql';
import type { Fmea, LinkedIssue, Proposal, Revision, Signal, Snapshot } from '../domain/types';
import { chunkRows } from './chunk';
import { runMigrations } from './migrations';
import { byCreated, byRevision, emptySnapshot, SNAPSHOT_KINDS, type Store } from './store';
import type { UpdateQueryResponse } from '@forge/sql';

type Row = { data: string };

/** Forge SQL implementation of Store. One statement per execute() call. */
export class SqlStore implements Store {
  private async q<T = Row>(query: string, ...params: unknown[]): Promise<T[]> {
    await runMigrations();
    const res = await sql.prepare<T>(query).bindParams(...(params as never[])).execute();
    return res.rows as T[];
  }
  private async one<T>(query: string, ...params: unknown[]): Promise<T | null> {
    const rows = await this.q<Row>(query, ...params);
    return rows.length ? (JSON.parse(rows[0].data) as T) : null;
  }
  private async many<T>(query: string, ...params: unknown[]): Promise<T[]> {
    return (await this.q<Row>(query, ...params)).map((r) => JSON.parse(r.data) as T);
  }

  async createFmea(f: Fmea) { await this.q('INSERT INTO fmea (id, data) VALUES (?, ?)', f.id, JSON.stringify(f)); }
  getFmea(id: string) { return this.one<Fmea>('SELECT data FROM fmea WHERE id = ?', id); }
  listFmeas() { return this.many<Fmea>('SELECT data FROM fmea ORDER BY id'); }
  async updateFmea(id: string, patch: Partial<Fmea>) {
    const cur = await this.getFmea(id);
    await this.q('UPDATE fmea SET data = ? WHERE id = ?', JSON.stringify({ ...cur, ...patch }), id);
  }

  async setCurrentRevision(fmeaId: string, expected: string | null, next: string) {
    await runMigrations();
    const res = await sql
      .prepare<UpdateQueryResponse>("UPDATE fmea SET data = JSON_SET(data, '$.currentRevisionId', ?) WHERE id = ? AND JSON_EXTRACT(data, '$.currentRevisionId') <=> CAST(? AS JSON)")
      .bindParams(next, fmeaId, JSON.stringify(expected))
      .execute();
    return (res.rows as UpdateQueryResponse).affectedRows === 1;
  }
  async createRevision(r: Revision) { await this.q('INSERT INTO fmea_revision (id, fmea_id, data) VALUES (?, ?, ?)', r.id, r.fmeaId, JSON.stringify(r)); }
  getRevision(id: string) { return this.one<Revision>('SELECT data FROM fmea_revision WHERE id = ?', id); }
  async listRevisions(fmeaId: string) { return (await this.many<Revision>('SELECT data FROM fmea_revision WHERE fmea_id = ?', fmeaId)).sort(byRevision); }
  async updateRevision(id: string, patch: Partial<Revision>) {
    const cur = await this.getRevision(id);
    await this.q('UPDATE fmea_revision SET data = ? WHERE id = ?', JSON.stringify({ ...cur, ...patch }), id);
  }

  async writeSnapshot(revisionId: string, s: Snapshot) {
    await this.q('DELETE FROM snap_row WHERE revision_id = ?', revisionId);
    const rows = SNAPSHOT_KINDS.flatMap((kind) => (s[kind] as { id: string }[]).map((r, seq) => [revisionId, kind, r.id, seq, JSON.stringify(r)]));
    for (const chunk of chunkRows(rows)) {
      const values = chunk.map(() => '(?, ?, ?, ?, ?)').join(', ');
      await this.q(`INSERT INTO snap_row (revision_id, kind, id, seq, data) VALUES ${values}`, ...chunk.flat());
    }
  }
  async readSnapshot(revisionId: string) {
    const rows = await this.q<{ kind: string; data: string }>('SELECT kind, data FROM snap_row WHERE revision_id = ? ORDER BY kind, seq', revisionId);
    const s = emptySnapshot() as unknown as Record<string, unknown[]>;
    for (const r of rows) s[r.kind].push(JSON.parse(r.data));
    return s as unknown as Snapshot;
  }
  async deleteRevision(revisionId: string) {
    await this.q('DELETE FROM snap_row WHERE revision_id = ?', revisionId);
    await this.q('DELETE FROM fmea_revision WHERE id = ?', revisionId);
  }

  async upsertLink(l: LinkedIssue) {
    const hit = await this.one<LinkedIssue>('SELECT data FROM issue_link WHERE issue_key = ? AND fmea_id = ? AND risk_lineage_id = ?', l.issueKey, l.fmeaId, l.riskLineageId);
    const stored = { ...l, id: hit?.id ?? l.id };
    if (hit) await this.q('UPDATE issue_link SET data = ? WHERE id = ?', JSON.stringify(stored), stored.id);
    else await this.q('INSERT INTO issue_link (id, issue_key, fmea_id, risk_lineage_id, data) VALUES (?, ?, ?, ?, ?)', stored.id, l.issueKey, l.fmeaId, l.riskLineageId, JSON.stringify(stored));
    return stored;
  }
  getLink(id: string) { return this.one<LinkedIssue>('SELECT data FROM issue_link WHERE id = ?', id); }
  async deleteLink(id: string) { await this.q('DELETE FROM issue_link WHERE id = ?', id); }
  listLinksByFmea(fmeaId: string) { return this.many<LinkedIssue>('SELECT data FROM issue_link WHERE fmea_id = ?', fmeaId); }
  listLinksByIssue(issueKey: string) { return this.many<LinkedIssue>('SELECT data FROM issue_link WHERE issue_key = ?', issueKey); }

  async saveProposal(p: Proposal) { await this.q('INSERT INTO proposal (id, issue_key, data) VALUES (?, ?, ?)', p.id, p.issueKey, JSON.stringify(p)); }
  getProposal(id: string) { return this.one<Proposal>('SELECT data FROM proposal WHERE id = ?', id); }
  async listProposalsByIssue(issueKey: string) { return (await this.many<Proposal>('SELECT data FROM proposal WHERE issue_key = ?', issueKey)).sort(byCreated); }
  async updateProposal(id: string, patch: Partial<Proposal>) {
    const cur = await this.getProposal(id);
    await this.q('UPDATE proposal SET data = ? WHERE id = ?', JSON.stringify({ ...cur, ...patch }), id);
  }

  async replaceSignals(fmeaId: string, signals: Signal[]) {
    await this.q('DELETE FROM signal_cache WHERE fmea_id = ?', fmeaId);
    const rows = signals.map((s, i) => [fmeaId, i, JSON.stringify(s)]);
    for (const chunk of chunkRows(rows)) {
      await this.q(`INSERT INTO signal_cache (fmea_id, seq, data) VALUES ${chunk.map(() => '(?, ?, ?)').join(', ')} ON DUPLICATE KEY UPDATE data = VALUES(data)`, ...chunk.flat());
    }
  }
  listSignals(fmeaId?: string) {
    return fmeaId
      ? this.many<Signal>('SELECT data FROM signal_cache WHERE fmea_id = ? ORDER BY seq', fmeaId)
      : this.many<Signal>('SELECT data FROM signal_cache ORDER BY fmea_id, seq');
  }

  async getConfig<T>(key: string, fallback: T): Promise<T> {
    const rows = await this.q<{ v: string }>('SELECT v FROM app_config WHERE k = ?', key);
    return rows.length ? (JSON.parse(rows[0].v) as T) : fallback;
  }
  async setConfig(key: string, value: unknown) {
    await this.q('INSERT INTO app_config (k, v) VALUES (?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v)', key, JSON.stringify(value));
  }
}
