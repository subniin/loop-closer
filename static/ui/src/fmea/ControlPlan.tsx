import type { CpRow, Snapshot } from '../shared/types';

const EDITABLE: [keyof CpRow, string][] = [['spec', 'Spec / tolerance'], ['evalMethod', 'Evaluation method'], ['sampleSize', 'Sample size'], ['frequency', 'Frequency'], ['controlMethod', 'Control method'], ['reactionPlan', 'Reaction plan']];

export function ControlPlan({ snap, editable, onChange }: { snap: Snapshot; editable: boolean; onChange: (s: Snapshot) => void }) {
  const step = (id: string) => snap.nodes.find((n) => n.id === id)?.label ?? '';
  const patch = (row: CpRow, field: keyof CpRow, value: string) => onChange({
    ...snap,
    cp: snap.cp.map((c) => (c.id === row.id ? { ...c, [field]: value, userEdited: c.userEdited.includes(field) ? c.userEdited : [...c.userEdited, field] } : c)),
  });
  if (!snap.cp.length) return <p className="muted">The control plan is derived from the PFMEA when a revision is approved.</p>;
  return (
    <div className="scroll">
      <table>
        <thead><tr><th>Process step</th><th>Characteristic</th><th>Class</th>{EDITABLE.map(([, l]) => <th key={l}>{l}</th>)}</tr></thead>
        <tbody>
          {snap.cp.map((c) => (
            <tr key={c.id}>
              <td>{step(c.stepNodeId)}</td>
              <td>{c.characteristic}</td>
              <td>{c.specialChar ?? ''}</td>
              {EDITABLE.map(([f, l]) => (
                <td key={f}>{editable
                  ? <input type="text" aria-label={l} value={String(c[f] ?? '')} onChange={(e) => patch(c, f, e.target.value)} />
                  : <>{String(c[f] ?? '')}{c.userEdited.includes(f) && <span className="muted"> ✎</span>}</>}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted">✎ = edited by hand; kept when the plan is re-derived from the PFMEA.</p>
    </div>
  );
}
