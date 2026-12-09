import { useEffect, useState } from 'react';
import { call } from '../shared/api';
import type { FmeaWithRevisions, Revision, Snapshot } from '../shared/types';
import { Action, Banner, errorText, Lozenge, useLoad } from '../shared/ui';
import { Worksheet } from './Worksheet';
import { ControlPlan } from './ControlPlan';
import { Revisions } from './Revisions';

type Sub = 'worksheet' | 'cp' | 'revisions';

export function FmeaDetail({ fmeaId, focus, onBack }: { fmeaId: string; focus?: string; onBack: () => void }) {
  const list = useLoad(() => call<FmeaWithRevisions[]>('listFmeas'), [fmeaId]);
  const fmea = list.data?.find((f) => f.id === fmeaId);
  const [revId, setRevId] = useState<string | null>(null);
  const [sub, setSub] = useState<Sub>('worksheet');
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);

  // Default to the newest draft, else the current approved revision.
  useEffect(() => {
    if (!fmea || revId) return;
    const draft = [...fmea.revisions].reverse().find((r) => r.status === 'draft');
    setRevId(draft?.id ?? fmea.currentRevisionId ?? fmea.revisions[0]?.id ?? null);
  }, [fmea, revId]);

  useEffect(() => {
    if (!revId) return;
    setSnap(null); setDirty(false);
    call<{ snapshot: Snapshot }>('getRevision', { revisionId: revId }).then((r) => setSnap(r.snapshot), (e) => setMsg({ kind: 'error', text: errorText(e) }));
  }, [revId]);

  if (list.error) return <Banner kind="error">{list.error}</Banner>;
  if (!fmea) return <p className="muted">Loading…</p>;
  const rev = fmea.revisions.find((r) => r.id === revId) as Revision | undefined;
  const editable = rev?.status === 'draft';
  const edit = (s: Snapshot) => { setSnap(s); setDirty(true); };

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); setMsg({ kind: 'success', text: ok }); } catch (e) { setMsg({ kind: 'error', text: errorText(e) }); }
  };
  const save = () => run(async () => { await call('saveDraft', { revisionId: revId, snapshot: snap }); setDirty(false); const r = await call<{ snapshot: Snapshot }>('getRevision', { revisionId: revId }); setSnap(r.snapshot); }, 'Draft saved.');
  const approve = () => run(async () => {
    if (dirty) await call('saveDraft', { revisionId: revId, snapshot: snap });
    await call('approveDraft', { revisionId: revId });
    await list.reload(); setRevId(null);
  }, `Rev ${rev?.revLabel} approved. The control plan was re-derived.`);
  const newDraft = () => run(async () => { const id = await call<string>('createDraft', { fmeaId }); await list.reload(); setRevId(id); }, 'New draft created from the current revision.');

  return (
    <section>
      <div className="spread">
        <div className="row">
          <Action kind="subtle" onClick={onBack}>← All FMEAs</Action>
          <h2 style={{ margin: 0 }}>{fmea.title}</h2>
          <Lozenge tone="blue">{fmea.type === 'P' ? 'PFMEA' : 'DFMEA'}</Lozenge>
        </div>
        <div className="row">
          <label className="muted" htmlFor="rev">Revision</label>
          <select id="rev" value={revId ?? ''} onChange={(e) => setRevId(e.target.value)}>
            {fmea.revisions.map((r) => (
              <option key={r.id} value={r.id}>Rev {r.revLabel} · {r.status}{r.id === fmea.currentRevisionId ? ' (current)' : ''}{r.sourceIssueKey ? ` · from ${r.sourceIssueKey}` : ''}</option>
            ))}
          </select>
          {editable ? (
            <>
              <Action disabled={!dirty} onClick={save}>Save draft</Action>
              <Action kind="primary" onClick={approve}>Approve Rev {rev?.revLabel}</Action>
            </>
          ) : <Action onClick={newDraft} disabled={!fmea.currentRevisionId}>New draft</Action>}
        </div>
      </div>
      {editable && <Banner kind="info">Draft: edit cells, then approve. Approved revisions are read-only.</Banner>}
      {msg && <Banner kind={msg.kind}>{msg.text}</Banner>}
      <nav className="tabs" role="tablist">
        {([['worksheet', 'Worksheet'], ['cp', 'Control plan'], ['revisions', 'Revisions & diff']] as [Sub, string][]).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={sub === k} onClick={() => setSub(k)}>{l}</button>
        ))}
      </nav>
      {!snap ? <p className="muted">Loading…</p>
        : sub === 'worksheet' ? <Worksheet snap={snap} editable={editable} onChange={edit} focus={focus} />
        : sub === 'cp' ? (fmea.type === 'P' ? <ControlPlan snap={snap} editable={editable} onChange={edit} /> : <p className="muted">Control plans are derived from PFMEAs only.</p>)
        : <Revisions revisions={fmea.revisions} />}
    </section>
  );
}
