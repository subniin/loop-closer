import { useState } from 'react';
import type { Proposal, ProposalChange, Snapshot } from '../shared/types';
import { rowPath, type SheetRow } from '../shared/rows';
import { Action, Banner, RatingSelect } from '../shared/ui';

export function ProposalView({ proposal, snap, rows, stale, onApprove, onReject }: { proposal: Proposal; snap?: Snapshot; rows: Map<string, SheetRow>; stale: boolean; onApprove: (edits: ProposalChange[] | null) => Promise<void>; onReject: () => Promise<void> }) {
  const [changes, setChanges] = useState<ProposalChange[]>(proposal.changes);
  const edited = JSON.stringify(changes) !== JSON.stringify(proposal.changes);
  const row = (lineageId: string) => rows.get(`${proposal.fmeaId}|${lineageId}`);
  const set = (i: number, p: Partial<ProposalChange>) => setChanges(changes.map((c, j) => (j === i ? ({ ...c, ...p } as ProposalChange) : c)));

  return (
    <div className="card">
      <div className="spread">
        <strong>Proposed revision {proposal.source === 'agent' ? '(drafted by Rovo agent)' : '(rule-based suggestion)'}</strong>
      </div>
      {(stale || !snap) && <Banner kind="warning">The FMEA has a newer revision than this proposal. Reject it, then click Suggest revision (or ask the agent) again.</Banner>}
      {changes.length === 0 && <p className="muted">The linked evidence does not contradict the current ratings. Approve to record the review as a new revision, or use “No change needed”.</p>}
      <ul>
        {changes.map((c, i) => {
          if (c.kind === 'addCause') return <li key={i}>Add cause “{c.text}” (O{c.o} D{c.d}) – <span className="muted">{c.rationale}</span></li>;
          const r = row(c.riskLineageId);
          return (
            <li key={i} style={{ marginBottom: 8 }}>
              <strong>{r ? rowPath(r) : c.riskLineageId}</strong>
              {c.kind === 'rate' ? (
                <div className="row">
                  {c.o !== undefined && <span>O {r?.risk.o} → <RatingSelect label="Proposed occurrence" value={c.o} onChange={(o) => set(i, { o })} /></span>}
                  {c.d !== undefined && <span>D {r?.risk.d} → <RatingSelect label="Proposed detection" value={c.d} onChange={(d) => set(i, { d })} /></span>}
                </div>
              ) : <div>Add {c.control} control: “{c.text}”</div>}
              <div className="muted">{c.rationale}</div>
            </li>
          );
        })}
      </ul>
      <div className="row">
        <Action kind="primary" disabled={!snap || stale} onClick={() => onApprove(edited ? changes : null)}>Approve revision</Action>
        <Action kind="subtle" onClick={onReject}>Reject</Action>
        {edited && <span className="muted">Your edits will be applied.</span>}
      </div>
    </div>
  );
}
