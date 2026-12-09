import type { Fmea, LinkedIssue, Proposal, Revision, Signal, Snapshot } from '../domain/types';
import { byCreated, byRevision, emptySnapshot, type Store } from './store';

const copy = <T>(v: T): T => structuredClone(v);

/** In-memory Store used by tests; same contract as SqlStore. */
export class MemoryStore implements Store {
  fmeas = new Map<string, Fmea>();
  revisions = new Map<string, Revision>();
  snapshots = new Map<string, Snapshot>();
  links = new Map<string, LinkedIssue>();
  proposals = new Map<string, Proposal>();
  signals = new Map<string, Signal[]>();
  config = new Map<string, unknown>();

  async createFmea(f: Fmea) { this.fmeas.set(f.id, copy(f)); }
  async getFmea(id: string) { return copy(this.fmeas.get(id) ?? null); }
  async listFmeas() { return copy([...this.fmeas.values()]); }
  async updateFmea(id: string, patch: Partial<Fmea>) { this.fmeas.set(id, { ...this.fmeas.get(id)!, ...copy(patch) }); }
  async setCurrentRevision(fmeaId: string, expected: string | null, next: string) {
    const f = this.fmeas.get(fmeaId);
    if (!f || f.currentRevisionId !== expected) return false;
    this.fmeas.set(fmeaId, { ...f, currentRevisionId: next });
    return true;
  }
  async createRevision(r: Revision) { this.revisions.set(r.id, copy(r)); }
  async getRevision(id: string) { return copy(this.revisions.get(id) ?? null); }
  async listRevisions(fmeaId: string) { return copy([...this.revisions.values()].filter((r) => r.fmeaId === fmeaId).sort(byRevision)); }
  async updateRevision(id: string, patch: Partial<Revision>) { this.revisions.set(id, { ...this.revisions.get(id)!, ...copy(patch) }); }
  async writeSnapshot(revisionId: string, s: Snapshot) { this.snapshots.set(revisionId, copy(s)); }
  async readSnapshot(revisionId: string) { return copy(this.snapshots.get(revisionId) ?? emptySnapshot()); }
  async deleteRevision(revisionId: string) { this.snapshots.delete(revisionId); this.revisions.delete(revisionId); }
  async upsertLink(l: LinkedIssue) {
    const hit = [...this.links.values()].find((x) => x.issueKey === l.issueKey && x.fmeaId === l.fmeaId && x.riskLineageId === l.riskLineageId);
    const stored = { ...copy(l), id: hit?.id ?? l.id };
    this.links.set(stored.id, stored);
    return copy(stored);
  }
  async getLink(id: string) { return copy(this.links.get(id) ?? null); }
  async deleteLink(id: string) { this.links.delete(id); }
  async listLinksByFmea(fmeaId: string) { return copy([...this.links.values()].filter((l) => l.fmeaId === fmeaId)); }
  async listLinksByIssue(issueKey: string) { return copy([...this.links.values()].filter((l) => l.issueKey === issueKey)); }
  async saveProposal(p: Proposal) { this.proposals.set(p.id, copy(p)); }
  async getProposal(id: string) { return copy(this.proposals.get(id) ?? null); }
  async listProposalsByIssue(issueKey: string) { return copy([...this.proposals.values()].filter((p) => p.issueKey === issueKey).sort(byCreated)); }
  async updateProposal(id: string, patch: Partial<Proposal>) { this.proposals.set(id, { ...this.proposals.get(id)!, ...copy(patch) }); }
  async replaceSignals(fmeaId: string, signals: Signal[]) { this.signals.set(fmeaId, copy(signals)); }
  async listSignals(fmeaId?: string) { return copy(fmeaId ? this.signals.get(fmeaId) ?? [] : [...this.signals.values()].flat()); }
  async getConfig<T>(key: string, fallback: T) { return (this.config.has(key) ? copy(this.config.get(key)) : fallback) as T; }
  async setConfig(key: string, value: unknown) { this.config.set(key, copy(value)); }
}
