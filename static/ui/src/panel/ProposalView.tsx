import { useState } from 'react';
import Button from '@atlaskit/button/new';
import Lozenge from '@atlaskit/lozenge';
import { Inline, Stack, Text } from '@atlaskit/primitives';
import type { Proposal, ProposalChange, Snapshot } from '../shared/types';
import { rowPath, type SheetRow } from '../shared/rows';
import { Action, Banner, Muted, RatingSelect } from '../shared/ui';

export function ProposalView({ proposal, snap, rows, stale, onApprove, onReject }: { proposal: Proposal; snap?: Snapshot; rows: Map<string, SheetRow>; stale: boolean; onApprove: (edits: ProposalChange[] | null) => Promise<void>; onReject: () => Promise<void> }) {
  const [changes, setChanges] = useState<ProposalChange[]>(proposal.changes);
  const edited = JSON.stringify(changes) !== JSON.stringify(proposal.changes);
  const row = (lineageId: string) => rows.get(`${proposal.fmeaId}|${lineageId}`);
  const set = (i: number, p: Partial<ProposalChange>) => setChanges(changes.map((c, j) => (j === i ? ({ ...c, ...p } as ProposalChange) : c)));

  return (
    <Stack space="space.150">
      <Inline space="space.100" alignBlock="center">
        <Text weight="medium">Proposed revision</Text>
        <Lozenge appearance={proposal.source === 'agent' ? 'new' : 'default'}>{proposal.source === 'agent' ? 'Drafted by Rovo' : 'Rule-based'}</Lozenge>
        {edited && <Lozenge appearance="inprogress">Edited by you</Lozenge>}
      </Inline>
      {(stale || !snap) && <Banner kind="warning" title="The FMEA has a newer revision">Reject this proposal, then suggest again or ask the agent.</Banner>}
      {changes.length === 0 && <Muted>The linked evidence does not contradict the current ratings. Approve to record the review as a new revision, or use “No change needed”.</Muted>}
      {changes.map((c, i) => {
        if (c.kind === 'addCause') return <Stack key={i} space="space.050"><Text weight="medium">Add cause “{c.text}”, O{c.o} D{c.d}</Text><Muted>{c.rationale}</Muted></Stack>;
        const r = row(c.riskLineageId);
        return (
          <Stack key={i} space="space.050">
            <Text weight="medium">{r ? rowPath(r) : c.riskLineageId}</Text>
            {c.kind === 'rate' ? (
              <Inline space="space.200" alignBlock="center">
                {c.o !== undefined && <Inline space="space.075" alignBlock="center"><Muted>Occurrence</Muted><span className="strike">{r?.risk.o}</span><Text>→</Text><RatingSelect label="Proposed occurrence" value={c.o} onChange={(o) => set(i, { o })} /></Inline>}
                {c.d !== undefined && <Inline space="space.075" alignBlock="center"><Muted>Detection</Muted><span className="strike">{r?.risk.d}</span><Text>→</Text><RatingSelect label="Proposed detection" value={c.d} onChange={(d) => set(i, { d })} /></Inline>}
              </Inline>
            ) : <Text>Add {c.control} control: “{c.text}”</Text>}
            <Muted>{c.rationale}</Muted>
          </Stack>
        );
      })}
      <Inline space="space.100" alignBlock="center">
        <Action kind="primary" disabled={!snap || stale} onClick={() => onApprove(edited ? changes : null)}>Approve revision</Action>
        <Button appearance="subtle" onClick={() => void onReject()}>Reject</Button>
      </Inline>
    </Stack>
  );
}
