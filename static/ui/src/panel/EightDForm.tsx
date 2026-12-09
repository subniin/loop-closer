import { useEffect, useState } from 'react';
import { Action } from '../shared/ui';

export interface EightD { problem: string; rootCause: string; actions: string; origin: 'customer' | 'internal' | 'supplier'; escaped: boolean; kind: 'CAPA' | 'NCR' | 'complaint' }
const EMPTY: EightD = { problem: '', rootCause: '', actions: '', origin: 'internal', escaped: false, kind: 'CAPA' };

export function EightDForm({ value, onSave }: { value: EightD | null; onSave: (e: EightD) => Promise<void> }) {
  const [open, setOpen] = useState(!value);
  const [e, setE] = useState<EightD>(value ?? EMPTY);
  useEffect(() => { setE(value ?? EMPTY); }, [value]);
  if (!open) {
    return (
      <div className="card">
        <div className="spread"><strong>8D summary</strong><Action kind="subtle" onClick={() => setOpen(true)}>Edit</Action></div>
        <div className="muted">{e.kind} · {e.origin}{e.escaped ? ' · escaped' : ''}</div>
        <div><strong>D4 root cause:</strong> {e.rootCause || '—'}</div>
      </div>
    );
  }
  return (
    <div className="card">
      <strong>8D summary</strong>
      <div className="row" style={{ margin: '6px 0' }}>
        <select aria-label="Issue kind" value={e.kind} onChange={(x) => setE({ ...e, kind: x.target.value as EightD['kind'] })}><option>CAPA</option><option>NCR</option><option>complaint</option></select>
        <select aria-label="Origin" value={e.origin} onChange={(x) => setE({ ...e, origin: x.target.value as EightD['origin'] })}><option value="customer">customer</option><option value="internal">internal</option><option value="supplier">supplier</option></select>
        <label className="row"><input type="checkbox" checked={e.escaped} onChange={(x) => setE({ ...e, escaped: x.target.checked })} /> Escaped our detection</label>
      </div>
      <label className="muted">D2 problem</label><textarea value={e.problem} onChange={(x) => setE({ ...e, problem: x.target.value })} />
      <label className="muted">D4 root cause</label><textarea value={e.rootCause} onChange={(x) => setE({ ...e, rootCause: x.target.value })} />
      <label className="muted">D5–D6 corrective actions</label><textarea value={e.actions} onChange={(x) => setE({ ...e, actions: x.target.value })} />
      <div className="row">
        <Action kind="primary" onClick={async () => { await onSave(e); setOpen(false); }}>Save 8D</Action>
        {value && <Action kind="subtle" onClick={() => setOpen(false)}>Cancel</Action>}
      </div>
    </div>
  );
}
