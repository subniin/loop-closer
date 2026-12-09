import { useEffect, useState } from 'react';
import { call } from '../shared/api';
import type { RowDiff } from '../../../../src/domain/diff';
import type { CpRow, Failure, Revision, RiskRow, Snapshot } from '../shared/types';
import { rowPath, sheetRows } from '../shared/rows';
import { Banner, errorText } from '../shared/ui';

type Diff = { risks: RowDiff<RiskRow>; failures: RowDiff<Failure>; cp: RowDiff<CpRow> };

function Changes<T extends { lineageId: string }>({ title, diff, label }: { title: string; diff: RowDiff<T>; label: (lineageId: string) => string }) {
  const none = !diff.added.length && !diff.removed.length && !diff.changed.length;
  return (
    <div className="card">
      <h3>{title}</h3>
      {none && <p className="muted">No changes.</p>}
      <ul>
        {diff.added.map((r) => <li key={`a${r.lineageId}`} className="add">+ {label(r.lineageId)}</li>)}
        {diff.removed.map((r) => <li key={`r${r.lineageId}`} className="del">− {label(r.lineageId)}</li>)}
        {diff.changed.map((c) => (
          <li key={`c${c.lineageId}`}>
            <strong>{label(c.lineageId)}</strong>
            <ul>{Object.keys(c.after).map((k) => (
              <li key={k} className="chg">{k}: <span className="del">{String((c.before as Record<string, unknown>)[k] ?? '—')}</span> → {String((c.after as Record<string, unknown>)[k] ?? '—')}</li>
            ))}</ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Revisions({ revisions }: { revisions: Revision[] }) {
  const [from, setFrom] = useState(revisions.at(-2)?.id ?? '');
  const [to, setTo] = useState(revisions.at(-1)?.id ?? '');
  const [result, setResult] = useState<{ diff: Diff; a: Snapshot; b: Snapshot } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!from || !to || from === to) { setResult(null); return; }
    Promise.all([
      call<Diff>('diff', { fromRevisionId: from, toRevisionId: to }),
      call<{ snapshot: Snapshot }>('getRevision', { revisionId: from }),
      call<{ snapshot: Snapshot }>('getRevision', { revisionId: to }),
    ]).then(([diff, a, b]) => { setResult({ diff, a: a.snapshot, b: b.snapshot }); setError(null); }, (e) => setError(errorText(e)));
  }, [from, to]);

  const riskLabel = (id: string) => {
    const row = [...sheetRows(result!.b), ...sheetRows(result!.a)].find((r) => r.risk.lineageId === id);
    return row ? rowPath(row) : id;
  };
  const failLabel = (id: string) => [...result!.b.failures, ...result!.a.failures].find((f) => f.lineageId === id)?.text ?? id;
  const cpLabel = (id: string) => [...result!.b.cp, ...result!.a.cp].find((c) => c.lineageId === id)?.characteristic ?? id;
  const opt = (r: Revision) => <option key={r.id} value={r.id}>Rev {r.revLabel} · {r.status}{r.sourceIssueKey ? ` · ${r.sourceIssueKey}` : ''}</option>;

  return (
    <section>
      <table>
        <thead><tr><th>Rev</th><th>Status</th><th>Approved</th><th>Source issue</th></tr></thead>
        <tbody>{revisions.map((r) => <tr key={r.id}><td>{r.revLabel}</td><td>{r.status}</td><td>{r.approvedAt?.replace('T', ' ').slice(0, 16) ?? ''}</td><td>{r.sourceIssueKey ?? ''}</td></tr>)}</tbody>
      </table>
      <div className="row" style={{ marginTop: 12 }}>
        <span className="muted">Compare</span>
        <select aria-label="From revision" value={from} onChange={(e) => setFrom(e.target.value)}>{revisions.map(opt)}</select>
        <span>→</span>
        <select aria-label="To revision" value={to} onChange={(e) => setTo(e.target.value)}>{revisions.map(opt)}</select>
      </div>
      {error && <Banner kind="error">{error}</Banner>}
      {result && (
        <>
          <Changes title="Risk rows" diff={result.diff.risks} label={riskLabel} />
          <Changes title="Control plan" diff={result.diff.cp} label={cpLabel} />
          <Changes title="Failures" diff={result.diff.failures} label={failLabel} />
        </>
      )}
    </section>
  );
}
