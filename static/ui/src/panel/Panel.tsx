import { useMemo, useState } from 'react';
import Button from '@atlaskit/button/new';
import Heading from '@atlaskit/heading';
import { ProgressTracker, type Stages } from '@atlaskit/progress-tracker';
import TextArea from '@atlaskit/textarea';
import Textfield from '@atlaskit/textfield';
import Lozenge from '@atlaskit/lozenge';
import { Inline, Stack, Text } from '@atlaskit/primitives';
import { call } from '../shared/api';
import type { FmeaWithRevisions, LinkedIssue, Proposal, Snapshot } from '../shared/types';
import { rowPath, sheetRows, type SheetRow } from '../shared/rows';
import { Action, ApLozenge, Banner, errorText, Loading, Muted, NoticeBanner, Panel as Card, type Notice, useLoad } from '../shared/ui';
import { EightDForm, type EightD } from './EightDForm';
import { ProposalView } from './ProposalView';

type PanelData = { eightD: EightD | null; review: { status: 'pending' | 'done'; revision?: string; reason?: string } | null; links: LinkedIssue[]; proposals: Proposal[] };

export function Panel({ issueKey }: { issueKey: string }) {
  const { data, error, reload } = useLoad(async () => {
    const [panel, fmeas] = await Promise.all([call<PanelData>('getPanel', { issueKey }), call<FmeaWithRevisions[]>('listFmeas')]);
    const snaps = new Map<string, Snapshot>();
    for (const f of fmeas) if (f.currentRevisionId) snaps.set(f.id, (await call<{ snapshot: Snapshot }>('getRevision', { revisionId: f.currentRevisionId })).snapshot);
    return { panel, fmeas, snaps };
  }, [issueKey]);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [noChange, setNoChange] = useState<string | null>(null);

  const rows = useMemo(() => {
    const m = new Map<string, SheetRow>();
    data?.snaps.forEach((s, fmeaId) => sheetRows(s).forEach((r) => m.set(`${fmeaId}|${r.risk.lineageId}`, r)));
    return m;
  }, [data]);

  if (error) return <Banner kind="error" title="Loop Closer could not load">{error}</Banner>;
  if (!data) return <Loading label="Loading Loop Closer" />;
  const { panel, fmeas, snaps } = data;
  const act = (fn: () => Promise<unknown>, ok?: string) => async () => {
    try { await fn(); setNotice(ok ? { kind: 'success', text: ok } : null); await reload(); }
    catch (e) { setNotice({ kind: (e as { type?: string }).type === 'conflict' ? 'warning' : 'error', text: errorText(e) }); }
  };
  const draft = [...panel.proposals].reverse().find((p) => p.status === 'draft');
  const fmeaTitle = (id: string) => fmeas.find((f) => f.id === id)?.title ?? id;
  const isCapa = panel.eightD?.kind === 'CAPA';
  const done = panel.review?.status === 'done';

  // Steps follow the work: describe the problem, tie it to FMEA rows, then review the FMEA.
  const stage = !panel.eightD ? 0 : !panel.links.length ? 1 : 2;
  const items: Stages = [
    { id: '8d', label: 'Describe', percentageComplete: panel.eightD ? 100 : 0, status: stage === 0 ? 'current' : 'visited', noLink: true },
    { id: 'link', label: 'Link FMEA rows', percentageComplete: panel.links.length ? 100 : 0, status: stage === 1 ? 'current' : stage > 1 ? 'visited' : 'unvisited', noLink: true },
    { id: 'review', label: isCapa ? 'Review FMEA' : 'Evidence recorded', percentageComplete: done || (!isCapa && panel.links.length) ? 100 : 0, status: stage === 2 && !done && isCapa ? 'current' : stage === 2 ? 'visited' : 'unvisited', noLink: true },
  ];

  return (
    <Stack space="space.200">
      <ProgressTracker items={items} spacing="compact" label="Loop Closer progress" />
      {panel.review?.status === 'pending' && <Banner kind="error" title="FMEA review pending">This CAPA cannot close until an FMEA revision is approved or “no change needed” is recorded.</Banner>}
      {done && <Banner kind="success" title="FMEA reviewed">{panel.review!.revision ? `Rev ${panel.review!.revision} approved.` : `No change needed: ${panel.review!.reason}`}</Banner>}
      {panel.eightD && !isCapa && panel.links.length > 0 && <Banner kind="info">This {panel.eightD.kind} is evidence only. It strengthens the case for revising the linked rows but never blocks closing.</Banner>}
      <NoticeBanner notice={notice} />

      <EightDForm value={panel.eightD} onSave={(e) => act(() => call('saveEightD', { issueKey, eightD: e }), '8D summary saved.')()} />

      <Card>
        <Heading size="xsmall" as="h3">Linked FMEA rows</Heading>
        {panel.links.length === 0 && <Muted>Link the failure mode and cause this issue is about. Best matches to the issue text are listed first.</Muted>}
        {panel.links.map((l) => {
          const r = rows.get(`${l.fmeaId}|${l.riskLineageId}`);
          return (
            <Inline key={l.id} spread="space-between" alignBlock="center">
              <Stack space="space.0">
                <Text weight="medium">{r ? rowPath(r) : l.riskLineageId}</Text>
                <Muted>{fmeaTitle(l.fmeaId)}{r ? `  ·  S${r.risk.s} O${r.risk.o} D${r.risk.d}` : ''}</Muted>
              </Stack>
              <Inline space="space.100" alignBlock="center">
                {r && <ApLozenge ap={r.risk.ap} />}
                <Button appearance="subtle" spacing="compact" onClick={act(() => call('unlinkIssue', { issueKey, linkId: l.id }), 'Row unlinked.')}>Unlink</Button>
              </Inline>
            </Inline>
          );
        })}
        <RowFinder issueKey={issueKey} fmeas={fmeas} snaps={snaps} linked={new Set(panel.links.map((l) => `${l.fmeaId}|${l.riskLineageId}`))} startOpen={panel.links.length === 0 && !!panel.eightD}
          onLink={(fmeaId, riskLineageId) => act(() => call('linkIssue', { issueKey, fmeaId, riskLineageId }), 'Row linked.')()} />
      </Card>

      {(isCapa || draft) && panel.links.length > 0 && (
        <Card>
          <Heading size="xsmall" as="h3">FMEA revision</Heading>
          {draft
            ? <ProposalView key={draft.id} proposal={draft} snap={snaps.get(draft.fmeaId)} rows={rows}
                stale={fmeas.find((f) => f.id === draft.fmeaId)?.currentRevisionId !== draft.baseRevisionId}
                onApprove={(edits) => act(() => call('approveProposal', { issueKey, proposalId: draft.id, edits }), 'FMEA revision approved. Control plan re-derived.')()}
                onReject={() => act(() => call('rejectProposal', { issueKey, proposalId: draft.id }), 'Proposal rejected.')()} />
            : <Inline space="space.150" alignBlock="center" shouldWrap>
                <Action kind={done ? 'default' : 'primary'} onClick={act(() => call('suggest', { issueKey }), 'Suggestion ready.')}>{done ? 'Suggest another revision' : 'Suggest revision'}</Action>
                <Muted>Rule-based from the linked evidence. Or ask the Loop Closer agent in Rovo.</Muted>
              </Inline>}
          {!done && isCapa && (noChange === null
            ? <Inline><Button appearance="subtle" onClick={() => setNoChange('')}>No change needed</Button></Inline>
            : <Stack space="space.100">
                <label htmlFor="nc"><Text weight="medium">Why does the FMEA not need to change?</Text></label>
                <TextArea id="nc" value={noChange} onChange={(e) => setNoChange(e.currentTarget.value)} minimumRows={2} />
                <Muted>Kept on the issue as the review record.</Muted>
                <Inline space="space.100">
                  <Action kind="primary" disabled={!noChange.trim()} onClick={act(async () => { await call('markNoChange', { issueKey, reason: noChange }); setNoChange(null); }, 'Recorded: no FMEA change needed.')}>Record</Action>
                  <Button appearance="subtle" onClick={() => setNoChange(null)}>Cancel</Button>
                </Inline>
              </Stack>)}
          {panel.proposals.some((p) => p.status !== 'draft') && (
            <Inline space="space.100" alignBlock="center" shouldWrap>
              <Muted>History</Muted>
              {panel.proposals.filter((p) => p.status !== 'draft').map((p) => <Lozenge key={p.id} appearance={p.status === 'approved' ? 'success' : 'default'}>{`${p.status} · ${p.source === 'agent' ? 'Rovo' : 'rules'}`}</Lozenge>)}
            </Inline>
          )}
        </Card>
      )}
    </Stack>
  );
}

function RowFinder({ issueKey, fmeas, snaps, linked, startOpen, onLink }: { issueKey: string; fmeas: FmeaWithRevisions[]; snaps: Map<string, Snapshot>; linked: Set<string>; startOpen: boolean; onLink: (fmeaId: string, riskLineageId: string) => void }) {
  const usable = fmeas.filter((f) => f.currentRevisionId);
  const [open, setOpen] = useState(startOpen);
  const [fmeaId, setFmeaId] = useState(usable[0]?.id ?? '');
  const [q, setQ] = useState('');
  const ranked = useLoad(() => (open && fmeaId ? call<{ riskLineageId: string; score: number }[]>('getCandidates', { issueKey, fmeaId }) : Promise.resolve([])), [open, fmeaId, issueKey]);
  if (!usable.length) return <Muted>No approved FMEA yet. Open Loop Closer from the Apps menu to import one.</Muted>;
  if (!open) return <Inline><Button onClick={() => setOpen(true)}>Find rows to link</Button></Inline>;

  const all = sheetRows(snaps.get(fmeaId)!);
  const score = new Map((ranked.data ?? []).map((r) => [r.riskLineageId, r.score]));
  const needle = q.toLowerCase();
  const shown = all
    .filter((r) => !needle || rowPath(r).toLowerCase().includes(needle) || r.fn.toLowerCase().includes(needle))
    .sort((a, b) => (score.get(b.risk.lineageId) ?? 0) - (score.get(a.risk.lineageId) ?? 0))
    .slice(0, 8);
  return (
    <Stack space="space.100">
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <select className="rating" aria-label="FMEA" value={fmeaId} onChange={(e) => setFmeaId(e.target.value)}>{usable.map((f) => <option key={f.id} value={f.id}>{f.title}</option>)}</select>
        <Textfield isCompact aria-label="Filter rows" placeholder="Filter rows" value={q} onChange={(e) => setQ(e.currentTarget.value)} width={220} />
        <Button appearance="subtle" spacing="compact" onClick={() => setOpen(false)}>Close</Button>
      </Inline>
      {ranked.loading && <Loading label="Ranking rows" />}
      {shown.map((r) => {
        const key = `${fmeaId}|${r.risk.lineageId}`;
        const s = score.get(r.risk.lineageId);
        return (
          <Inline key={key} spread="space-between" alignBlock="center">
            <Stack space="space.0">
              <Text>{rowPath(r)}</Text>
              <Muted>{s ? `Matches ${Math.round(s * 100)}% of the issue text` : r.fn}</Muted>
            </Stack>
            {linked.has(key) ? <Lozenge appearance="success">Linked</Lozenge> : <Button spacing="compact" onClick={() => onLink(fmeaId, r.risk.lineageId)}>Link</Button>}
          </Inline>
        );
      })}
    </Stack>
  );
}
