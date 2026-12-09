import { migrationRunner } from '@forge/sql';

// Each entity is stored as JSON in `data`; only the columns we filter on are real columns.
// Forge SQL has no foreign keys: cleanup is done by SqlStore.
const DDL: [string, string][] = [
  ['v001_fmea', 'CREATE TABLE IF NOT EXISTS fmea (id VARCHAR(64) PRIMARY KEY, data LONGTEXT NOT NULL)'],
  ['v002_revision', 'CREATE TABLE IF NOT EXISTS fmea_revision (id VARCHAR(64) PRIMARY KEY, fmea_id VARCHAR(64) NOT NULL, data LONGTEXT NOT NULL, INDEX idx_rev_fmea (fmea_id))'],
  ['v003_snap_row', 'CREATE TABLE IF NOT EXISTS snap_row (revision_id VARCHAR(64) NOT NULL, kind VARCHAR(16) NOT NULL, id VARCHAR(64) NOT NULL, seq INT NOT NULL, data LONGTEXT NOT NULL, PRIMARY KEY (revision_id, kind, id))'],
  ['v004_issue_link', 'CREATE TABLE IF NOT EXISTS issue_link (id VARCHAR(64) PRIMARY KEY, issue_key VARCHAR(64) NOT NULL, fmea_id VARCHAR(64) NOT NULL, risk_lineage_id VARCHAR(64) NOT NULL, data LONGTEXT NOT NULL, UNIQUE KEY uq_link (issue_key, fmea_id, risk_lineage_id), INDEX idx_link_fmea (fmea_id))'],
  ['v005_proposal', 'CREATE TABLE IF NOT EXISTS proposal (id VARCHAR(64) PRIMARY KEY, issue_key VARCHAR(64) NOT NULL, data LONGTEXT NOT NULL, INDEX idx_prop_issue (issue_key))'],
  ['v006_signal', 'CREATE TABLE IF NOT EXISTS signal_cache (fmea_id VARCHAR(64) NOT NULL, seq INT NOT NULL, data LONGTEXT NOT NULL, PRIMARY KEY (fmea_id, seq))'],
  ['v007_config', 'CREATE TABLE IF NOT EXISTS app_config (k VARCHAR(64) PRIMARY KEY, v LONGTEXT NOT NULL)'],
];

let ready: Promise<unknown> | null = null;

/** Run pending migrations once per function instance. */
export function runMigrations(): Promise<unknown> {
  if (!ready) {
    for (const [name, stmt] of DDL) migrationRunner.enqueue(name, stmt);
    ready = migrationRunner.run().catch((e) => { ready = null; throw e; });
  }
  return ready;
}
