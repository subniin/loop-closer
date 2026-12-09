import { useState } from 'react';
import { call } from '../shared/api';
import type { FmeaWithRevisions } from '../shared/types';
import { Action, Banner, errorText, Lozenge, useLoad } from '../shared/ui';

const TEMPLATE_P = 'Process Step,Work Element,Function,Failure Effect,S,Failure Mode,Failure Cause,Prevention Control,O,Detection Control,D,Special Characteristic';
const TEMPLATE_D = 'Subsystem,Component,Function,Failure Effect,S,Failure Mode,Failure Cause,Prevention Control,O,Detection Control,D,Special Characteristic';

export function FmeaList({ onOpen }: { onOpen: (fmeaId: string) => void }) {
  const { data, error, reload } = useLoad(() => call<FmeaWithRevisions[]>('listFmeas'), []);
  const [title, setTitle] = useState('');
  const [csv, setCsv] = useState<{ name: string; text: string } | null>(null);
  const [msg, setMsg] = useState<{ kind: 'error' | 'warning' | 'success'; text: string } | null>(null);
  const [showTemplate, setShowTemplate] = useState(false);

  const doImport = async () => {
    try {
      const r = await call<{ fmeaId: string; warnings: string[] }>('importCsv', { title, csvText: csv!.text });
      setMsg(r.warnings.length ? { kind: 'warning', text: `Imported as draft Rev A with ${r.warnings.length} skipped row(s): ${r.warnings.join(' · ')}` } : { kind: 'success', text: 'Imported as draft Rev A. Open it to review and approve.' });
      setTitle(''); setCsv(null); await reload();
    } catch (e) { setMsg({ kind: 'error', text: errorText(e) }); }
  };

  return (
    <section>
      {error && <Banner kind="error">{error}</Banner>}
      <table>
        <thead><tr><th>Type</th><th>Title</th><th>Current revision</th><th>Drafts</th><th /></tr></thead>
        <tbody>
          {data?.map((f) => {
            const cur = f.revisions.find((r) => r.id === f.currentRevisionId);
            const drafts = f.revisions.filter((r) => r.status === 'draft').length;
            return (
              <tr key={f.id}>
                <td><Lozenge tone="blue">{f.type === 'P' ? 'PFMEA' : 'DFMEA'}</Lozenge></td>
                <td>{f.title}</td>
                <td>{cur ? `Rev ${cur.revLabel} · ${cur.approvedAt?.slice(0, 10)}` : <span className="muted">not approved yet</span>}</td>
                <td>{drafts || ''}</td>
                <td><Action kind="subtle" onClick={() => onOpen(f.id)}>Open</Action></td>
              </tr>
            );
          })}
          {data?.length === 0 && <tr><td colSpan={5} className="muted">No FMEAs yet. Import one below.</td></tr>}
        </tbody>
      </table>

      {data?.length === 0 && (
        <Banner kind="info">
          <div className="spread"><span>New here? Load an example brake-caliper PFMEA (20 risk rows) to try the CAPA loop.</span>
            <Action kind="primary" onClick={async () => {
              try { await call('loadSample'); setMsg({ kind: 'success', text: 'Example loaded as draft Rev A. Open it and approve.' }); await reload(); } catch (e) { setMsg({ kind: 'error', text: errorText(e) }); }
            }}>Load example FMEA</Action></div>
        </Banner>
      )}
      <div className="card">
        <h3>Import FMEA from CSV</h3>
        <div className="row">
          <input type="text" placeholder="Title, e.g. Caliper machining" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="FMEA title" />
          <input type="file" accept=".csv,text/csv" aria-label="CSV file" onChange={async (e) => {
            const file = e.target.files?.[0];
            setCsv(file ? { name: file.name, text: await file.text() } : null);
          }} />
          <Action kind="primary" disabled={!title.trim() || !csv?.text.trim()} onClick={doImport}>Import</Action>
          <Action kind="subtle" onClick={() => setShowTemplate(!showTemplate)}>{showTemplate ? 'Hide' : 'Show'} CSV template</Action>
        </div>
        <textarea aria-label="Or paste CSV" placeholder="…or paste CSV text here (e.g. copied from Excel saved as CSV)" value={csv?.name === 'pasted' ? csv.text : ''}
          onChange={(e) => setCsv(e.target.value ? { name: 'pasted', text: e.target.value } : null)} style={{ marginTop: 8 }} />
        {showTemplate && (
          <>
            <p className="muted">First line decides the type. One row per failure-mode × cause. S/O/D are integers 1–10.</p>
            <pre>{`PFMEA:\n${TEMPLATE_P}\n\nDFMEA:\n${TEMPLATE_D}`}</pre>
          </>
        )}
        {msg && <Banner kind={msg.kind}>{msg.text}</Banner>}
      </div>
    </section>
  );
}
