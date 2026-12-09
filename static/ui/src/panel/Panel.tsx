import { useMemo, useState } from 'react';
import { call } from '../shared/api';
import type { FmeaWithRevisions, LinkedIssue, Proposal, Snapshot } from '../shared/types';
import { rowPath, sheetRows, type SheetRow } from '../shared/rows';
import { Action, Banner, errorText, useLoad } from '../shared/ui';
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
  const [msg, setMsg] = useState<{ kind: 'error' | 'success' | 'warning'; text: string } | null>(null);
  const [noChange, setNoChange] = useState<string | null>(null);

  const rows = useMemo(() => {
    const m = new Map<string, SheetRow>();
    data?.snaps.forEach((s, fmeaId) => sheetRows(s).forEach((r) => m.set(`${fmeaId}|${r.risk.lineageId}`, r)));
    return m;
  }, [data]);

  if (error) return <Banner kind="error">{error}</Banner>;
  if (!data) return <p className="muted">Loading…</p>;
  const { panel, fmeas, snaps } = data;
  const act = (fn: () => Promise<unknown>, ok?: string) => async () => {
    try { await fn(); setMsg(ok ? { kind: 'success', text: ok } : null); await reload(); }
    catch (e) {
      const err = e as { type?: string };
      setMsg({ kind: err.type === 'conflict' ? 'warning' : 'error', text: errorText(e) });
    }
  };
  const draft = [...panel.proposals].reverse().find((p) => p.status === 'draft');
  const fmeaTitle = (id: string) => fmeas.find((f) => f.id === id)?.title ?? id;

  return (
    <section style={{ padding: 4 }}>
      {panel.review?.status === 'pending' && <Banner kind="error"><strong>FMEA review pending</strong> – closing this issue is blocked until the FMEA revision is approved or “no change needed” is recorded.</Banner>}
      {panel.review?.status === 'done' && <Banner kind="success"><strong>FMEA reviewed</strong> – {panel.review.revision ? `Rev ${panel.review.revision} approved.` : `No change needed: ${panel.review.reason}`}</Banner>}
      {msg && <Banner kind={msg.kind}>{msg.text}</Banner>}

      <EightDForm value={panel.eightD} onSave={(e) => act(() => call('saveEightD', { issueKey, eightD: e }), '8D summary saved.')()} />

      <h3>Linked FMEA rows</h3>
      {panel.links.length === 0 && <p className="muted">No FMEA rows linked yet.</p>}
      <ul>
        {panel.links.map((l) => {
          const r = rows.get(`${l.fmeaId}|${l.riskLineageId}`);
          return (
            <li key={l.id} className="spread">
              <span>{fmeaTitle(l.fmeaId)} › {r ? rowPath(r) : l.riskLineageId} {r && <span className="muted">O{r.risk.o} D{r.risk.d}</span>}</span>
              <Action kind="subtle" onClick={act(() => call('unlinkIssue', { issueKey, linkId: l.id }))}>Unlink</Action>
            </li>
          );
        })}
      </ul>
      <RowFinder issueKey={issueKey} fmeas={fmeas} snaps={snaps} linked={new Set(panel.links.map((l) => `${l.fmeaId}|${l.riskLineageId}`))}
        onLink={(fmeaId, riskLineageId) => act(() => call('linkIssue', { issueKey, fmeaId, riskLineageId }), 'Row linked.')()} />

      <h3>FMEA revision</h3>
      {draft
        ? <ProposalView key={draft.id} proposal={draft} snap={snaps.get(draft.fmeaId)} rows={rows}
            stale={fmeas.find((f) => f.id === draft.fmeaId)?.currentRevisionId !== draft.baseRevisionId}
            onApprove={(edits) => act(() => call('approveProposal', { issueKey, proposalId: draft.id, edits }), 'FMEA revision approved. Control plan re-derived.')()}
            onReject={() => act(() => call('rejectProposal', { issueKey, proposalId: draft.id }), 'Proposal rejected.')()} />
        : <div className="row">
            <Action kind="primary" onClick={act(() => call('suggest', { issueKey }), 'Suggestion ready below.')}>Suggest revision</Action>
            <span className="muted">or ask the Loop Closer agent in Rovo.</span>
          </div>}
      {panel.review?.status !== 'done' && (
        <div style={{ marginTop: 8 }}>
          {noChange === null
            ? <Action kind="subtle" onClick={() => setNoChange('')}>No change needed…</Action>
            : <div className="card">
                <label className="muted" htmlFor="nc">Why does the FMEA not need to change? (kept on the issue)</label>
                <textarea id="nc" value={noChange} onChange={(e) => setNoChange(e.target.value)} />
                <div className="row">
                  <Action kind="primary" disabled={!noChange.trim()} onClick={act(async () => { await call('markNoChange', { issueKey, reason: noChange }); setNoChange(null); }, 'Recorded: no FMEA change needed.')}>Record</Action>
                  <Action kind="subtle" onClick={() => setNoChange(null)}>Cancel</Action>
                </div>
              </div>}
        </div>
      )}
      {panel.proposals.filter((p) => p.status !== 'draft').length > 0 && (
        <p className="muted">History: {panel.proposals.filter((p) => p.status !== 'draft').map((p) => `${p.status} (${p.source})`).join(', ')}</p>
      )}
    </section>
  );
}

function RowFinder({ issueKey, fmeas, snaps, linked, onLink }: { issueKey: string; fmeas: FmeaWithRevisions[]; snaps: Map<string, Snapshot>; linked: Set<string>; onLink: (fmeaId: string, riskLineageId: string) => void }) {
  const usable = fmeas.filter((f) => f.currentRevisionId);
  const [open, setOpen] = useState(false);
  const [fmeaId, setFmeaId] = useState(usable[0]?.id ?? '');
  const [q, setQ] = useState('');
  const ranked = useLoad(() => (open && fmeaId ? call<{ riskLineageId: string; score: number }[]>('getCandidates', { issueKey, fmeaId }) : Promise.resolve([])), [open, fmeaId, issueKey]);
  if (!usable.length) return <p className="muted">No approved FMEA yet. Open Loop Closer from the Apps menu to import one.</p>;
  if (!open) return <Action onClick={() => setOpen(true)}>Find rows to link</Action>;

  const all = sheetRows(snaps.get(fmeaId)!);
  const score = new Map((ranked.data ?? []).map((r) => [r.riskLineageId, r.score]));
  const shown = all
    .filter((r) => !q || rowPath(r).toLowerCase().includes(q.toLowerCase()) || r.fn.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (score.get(b.risk.lineageId) ?? 0) - (score.get(a.risk.lineageId) ?? 0))
    .slice(0, 12);
  return (
    <div className="card">
      <div className="row">
        <select aria-label="FMEA" value={fmeaId} onChange={(e) => setFmeaId(e.target.value)}>{usable.map((f) => <option key={f.id} value={f.id}>{f.title}</option>)}</select>
        <input type="text" placeholder="Filter rows" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter rows" />
        <Action kind="subtle" onClick={() => setOpen(false)}>Close</Action>
      </div>
      <p className="muted">Best matches to this issue’s text come first.</p>
      <ul>
        {shown.map((r) => {
          const key = `${fmeaId}|${r.risk.lineageId}`;
          return (
            <li key={key} className="spread">
              <span>{rowPath(r)} {score.has(r.risk.lineageId) && <span className="muted">match {Math.round(score.get(r.risk.lineageId)! * 100)}%</span>}</span>
              {linked.has(key) ? <span className="muted">linked</span> : <Action kind="subtle" onClick={() => onLink(fmeaId, r.risk.lineageId)}>Link</Action>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
