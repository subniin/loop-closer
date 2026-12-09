import { useMemo, useState } from 'react';
import type { RiskRow, Snapshot, StructureNode } from '../shared/types';
import { sheetRows } from '../shared/rows';
import { apTone, Lozenge, RatingSelect } from '../shared/ui';

function Tree({ nodes, selected, onSelect }: { nodes: StructureNode[]; selected: string | null; onSelect: (id: string | null) => void }) {
  const kids = (id: string | null) => nodes.filter((n) => n.parentId === id);
  const render = (n: StructureNode) => (
    <li key={n.id}>
      <button aria-pressed={selected === n.id} onClick={() => onSelect(n.level === 1 ? null : n.id)}>{n.label}</button>
      {kids(n.id).length > 0 && <ul>{kids(n.id).map(render)}</ul>}
    </li>
  );
  return <nav className="tree" aria-label="Structure"><ul style={{ paddingLeft: 0 }}>{kids(null).map(render)}</ul></nav>;
}

export function Worksheet({ snap, editable, onChange, focus }: { snap: Snapshot; editable: boolean; onChange: (s: Snapshot) => void; focus?: string }) {
  const [node, setNode] = useState<string | null>(null);
  const rows = useMemo(() => sheetRows(snap), [snap]);
  const shown = node ? rows.filter((r) => r.stepId === node || r.elementId === node) : rows;
  const patch = (id: string, p: Partial<RiskRow>) => onChange({ ...snap, risks: snap.risks.map((r) => (r.id === id ? { ...r, ...p } : r)) });

  return (
    <div className="layout">
      <Tree nodes={snap.nodes} selected={node} onSelect={setNode} />
      <div className="scroll">
        <table>
          <thead><tr><th>Step</th><th>Function</th><th>Failure effect (S)</th><th>Failure mode</th><th>Failure cause</th><th>Prevention</th><th>O</th><th>Detection</th><th>D</th><th>AP</th><th>SC</th><th>Actions</th></tr></thead>
          <tbody>
            {shown.map(({ risk: r, ...x }) => (
              <tr key={r.id} className={r.lineageId === focus ? 'hit' : undefined}>
                <td>{x.step}<div className="muted">{x.element}</div></td>
                <td>{x.fn}</td>
                <td>{x.fe}</td>
                <td>{x.fm}</td>
                <td>{x.fc}</td>
                <td>{editable ? <input type="text" aria-label="Prevention control" value={r.prevention} onChange={(e) => patch(r.id, { prevention: e.target.value })} /> : r.prevention}</td>
                <td>{editable ? <RatingSelect label="Occurrence" value={r.o} onChange={(o) => patch(r.id, { o })} /> : r.o}</td>
                <td>{editable ? <input type="text" aria-label="Detection control" value={r.detection} onChange={(e) => patch(r.id, { detection: e.target.value })} /> : r.detection}</td>
                <td>{editable ? <RatingSelect label="Detection" value={r.d} onChange={(d) => patch(r.id, { d })} /> : r.d}</td>
                <td><Lozenge tone={apTone(r.ap)}>{r.ap}</Lozenge></td>
                <td>{r.specialChar ?? ''}</td>
                <td>{x.openActions || ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted">AP is recalculated from S/O/D when the draft is saved.</p>
      </div>
    </div>
  );
}
