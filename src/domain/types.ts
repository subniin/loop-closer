// Shared domain types for Loop Closer. Every module in src/ builds on these.

export type FmeaType = 'P' | 'D';
export type Ap = 'H' | 'M' | 'L';

export interface StructureNode { id: string; lineageId: string; parentId: string | null; level: 1 | 2 | 3; label: string; kind: string | null }
export interface FunctionRow { id: string; lineageId: string; nodeId: string; text: string; requirement: string | null }
export interface Failure { id: string; lineageId: string; functionId: string; role: 'FE' | 'FM' | 'FC'; text: string; severity: number | null }
/** Failure chain link: FC→FM and FM→FE. */
export interface FailureLink { id: string; lineageId: string; fromId: string; toId: string }
export interface RiskRow { id: string; lineageId: string; fmId: string; fcId: string; prevention: string; detection: string; s: number; o: number; d: number; ap: Ap; specialChar: string | null }
export interface ActionRow { id: string; lineageId: string; riskId: string; kind: 'prevent' | 'detect'; text: string; jiraIssueKey: string | null; targetO: number | null; targetD: number | null; status: 'open' | 'done' }
export interface CpRow { id: string; lineageId: string; riskId: string | null; stepNodeId: string; characteristic: string; charType: 'product' | 'process'; specialChar: string | null; spec: string; evalMethod: string; sampleSize: string; frequency: string; controlMethod: string; reactionPlan: string; userEdited: string[] }
export interface Snapshot { nodes: StructureNode[]; functions: FunctionRow[]; failures: Failure[]; links: FailureLink[]; risks: RiskRow[]; actions: ActionRow[]; cp: CpRow[] }

export interface Fmea { id: string; type: FmeaType; title: string; scope: string; ownerAccountId: string; currentRevisionId: string | null; projectKey: string | null }
export interface Revision { id: string; fmeaId: string; revLabel: string; status: 'draft' | 'approved'; baseRevisionId: string | null; createdBy: string; approvedBy: string | null; approvedAt: string | null; sourceIssueKey: string | null; createdAt: string }
export interface LinkedIssue { id: string; issueKey: string; kind: 'CAPA' | 'NCR' | 'complaint'; origin: 'customer' | 'internal' | 'supplier'; escaped: boolean; occurredAt: string; fmeaId: string; riskLineageId: string; linkSource: 'agent' | 'rule' | 'manual'; confirmed: boolean; closedAt: string | null }

export type ProposalChange =
  | { kind: 'rate'; riskLineageId: string; o?: number; d?: number; rationale: string }
  | { kind: 'addControl'; riskLineageId: string; control: 'prevention' | 'detection'; text: string; rationale: string }
  | { kind: 'addCause'; fmLineageId: string; text: string; o: number; d: number; prevention: string; detection: string; rationale: string };
export interface Proposal { id: string; issueKey: string; fmeaId: string; baseRevisionId: string; changes: ProposalChange[]; status: 'draft' | 'approved' | 'rejected'; source: 'agent' | 'panel'; createdAt: string }

export type SignalKind = 'O_UNDERRATED' | 'D_OVERRATED' | 'CP_MISSING' | 'STALE_AFTER_CAPA' | 'AP_HIGH_NO_ACTION';
export interface Signal { kind: SignalKind; fmeaId: string; riskLineageId: string; detail: Record<string, unknown> }

export interface ApRule { sMin: number; oMin: number; dMin: number; ap: Ap }
export interface SignalConfig { windowDays: number; minCount: number; oUnderratedMax: number; dOverratedMax: number }
export const DEFAULT_SIGNAL_CONFIG: SignalConfig = { windowDays: 90, minCount: 2, oUnderratedMax: 4, dOverratedMax: 4 };

export type IdGen = () => string;
