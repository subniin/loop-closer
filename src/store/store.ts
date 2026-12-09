import type { Fmea, LinkedIssue, Proposal, Revision, Signal, Snapshot } from '../domain/types';

/** Persistence port. SqlStore in production, MemoryStore in tests. */
export interface Store {
  createFmea(f: Fmea): Promise<void>;
  getFmea(id: string): Promise<Fmea | null>;
  listFmeas(): Promise<Fmea[]>;
  updateFmea(id: string, patch: Partial<Fmea>): Promise<void>;
  createRevision(r: Revision): Promise<void>;
  getRevision(id: string): Promise<Revision | null>;
  listRevisions(fmeaId: string): Promise<Revision[]>;
  updateRevision(id: string, patch: Partial<Revision>): Promise<void>;
  /** Replaces all rows of that revision. */
  writeSnapshot(revisionId: string, s: Snapshot): Promise<void>;
  readSnapshot(revisionId: string): Promise<Snapshot>;
  /** Removes rows and the revision record. */
  deleteRevision(revisionId: string): Promise<void>;
  /** Unique on (issueKey, fmeaId, riskLineageId); returns the stored link. */
  upsertLink(l: LinkedIssue): Promise<LinkedIssue>;
  deleteLink(id: string): Promise<void>;
  listLinksByFmea(fmeaId: string): Promise<LinkedIssue[]>;
  listLinksByIssue(issueKey: string): Promise<LinkedIssue[]>;
  saveProposal(p: Proposal): Promise<void>;
  getProposal(id: string): Promise<Proposal | null>;
  listProposalsByIssue(issueKey: string): Promise<Proposal[]>;
  updateProposal(id: string, patch: Partial<Proposal>): Promise<void>;
  replaceSignals(fmeaId: string, signals: Signal[]): Promise<void>;
  listSignals(fmeaId?: string): Promise<Signal[]>;
  getConfig<T>(key: string, fallback: T): Promise<T>;
  setConfig(key: string, value: unknown): Promise<void>;
}

export const SNAPSHOT_KINDS = ['nodes', 'functions', 'failures', 'links', 'risks', 'actions', 'cp'] as const;
export const emptySnapshot = (): Snapshot => ({ nodes: [], functions: [], failures: [], links: [], risks: [], actions: [], cp: [] });
