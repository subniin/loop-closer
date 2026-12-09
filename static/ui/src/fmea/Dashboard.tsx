import { call } from '../shared/api';
import type { FmeaWithRevisions, Signal, SignalKind, Snapshot } from '../shared/types';
import { rowPath, sheetRows } from '../shared/rows';
import { Action, Banner, Lozenge, useLoad } from '../shared/ui';

export const SIGNAL_TEXT: Record<SignalKind, { title: string; tone: 'red' | 'yellow' | 'blue' }> = {
  O_UNDERRATED: { title: 'Occurrence underrated', tone: 'red' },
  D_OVERRATED: { title: 'Detection overrated', tone: 'red' },
  CP_MISSING: { title: 'Missing from control plan', tone: 'yellow' },
  STALE_AFTER_CAPA: { title: 'FMEA not revised after CAPA', tone: 'yellow' },
  AP_HIGH_NO_ACTION: { title: 'High AP without open action', tone: 'blue' },
};

export function detailText(s: Signal): string {
  const d = s.detail as Record<string, unknown>;
  switch (s.kind) {
    case 'O_UNDERRATED': return `${d.count} linked issues in the window, O = ${d.o}`;
    case 'D_OVERRATED': return `${(d.issueKeys as string[]).join(', ')} reached the customer or escaped, D = ${d.d}`;
    case 'CP_MISSING': return d.specialChar ? `Special characteristic ${d.specialChar} has no control plan row` : `${d.linked} linked issue(s), no control plan row`;
    case 'STALE_AFTER_CAPA': return `${d.issueKey} closed ${String(d.closedAt).slice(0, 10)} after the last approved revision`;
    case 'AP_HIGH_NO_ACTION': return `S${d.s} O${d.o} D${d.d}`;
  }
}

export function Dashboard({ onOpen }: { onOpen: (fmeaId: string, riskLineageId: string) => void }) {
  const { data, error, reload } = useLoad(async () => {
    const [signals, fmeas] = await Promise.all([call<Signal[]>('getDashboard'), call<FmeaWithRevisions[]>('listFmeas')]);
    const snaps = new Map<string, Snapshot>();
    for (const f of fmeas) if (f.currentRevisionId) snaps.set(f.id, (await call<{ snapshot: Snapshot }>('getRevision', { revisionId: f.currentRevisionId })).snapshot);
    return { signals, fmeas, snaps };
  }, []);
  if (error) return <Banner kind="error">{error}</Banner>;
  if (!data) return <p className="muted">Checking FMEAs against linked CAPA/NCR evidence…</p>;

  const label = (s: Signal) => {
    const snap = data.snaps.get(s.fmeaId);
    const row = snap && sheetRows(snap).find((r) => r.risk.lineageId === s.riskLineageId);
    return row ? rowPath(row) : s.riskLineageId;
  };
  const title = (id: string) => data.fmeas.find((f) => f.id === id)?.title ?? id;
  const counts = (Object.keys(SIGNAL_TEXT) as SignalKind[]).map((k) => [k, data.signals.filter((s) => s.kind === k).length] as const);

  return (
    <section>
      <div className="spread">
        <p className="muted">Rule-based checks of FMEA ratings against linked CAPA/NCR issues. Thresholds are in Settings.</p>
        <Action onClick={reload}>Recheck</Action>
      </div>
      <div className="row">{counts.map(([k, n]) => <span key={k} className="card" style={{ margin: 0 }}><strong style={{ fontSize: 20 }}>{n}</strong> <span className="muted">{SIGNAL_TEXT[k].title}</span></span>)}</div>
      <table style={{ marginTop: 12 }}>
        <thead><tr><th>Signal</th><th>FMEA</th><th>Row</th><th>Why</th><th /></tr></thead>
        <tbody>
          {data.signals.map((s, i) => (
            <tr key={i}>
              <td><Lozenge tone={SIGNAL_TEXT[s.kind].tone}>{SIGNAL_TEXT[s.kind].title}</Lozenge></td>
              <td>{title(s.fmeaId)}</td>
              <td>{label(s)}</td>
              <td>{detailText(s)}</td>
              <td><Action kind="subtle" onClick={() => onOpen(s.fmeaId, s.riskLineageId)}>Open row</Action></td>
            </tr>
          ))}
          {!data.signals.length && <tr><td colSpan={5} className="muted">No contradictions found.</td></tr>}
        </tbody>
      </table>
    </section>
  );
}
