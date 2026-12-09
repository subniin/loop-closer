import { useMemo, useState } from 'react';
import Badge from '@atlaskit/badge';
import DynamicTable from '@atlaskit/dynamic-table';
import Textfield from '@atlaskit/textfield';
import { Inline, Stack, Text } from '@atlaskit/primitives';
import type { RiskRow, Snapshot, StructureNode } from '../shared/types';
import { sheetRows } from '../shared/rows';
import { ApLozenge, Muted, RatingSelect } from '../shared/ui';

function Tree({ nodes, selected, onSelect }: { nodes: StructureNode[]; selected: string | null; onSelect: (id: string | null) => void }) {
  const kids = (id: string | null) => nodes.filter((n) => n.parentId === id);
  const render = (n: StructureNode) => (
    <li key={n.id}>
      <button type="button" className="tree-node" aria-pressed={selected === n.id || (n.level === 1 && !selected)} onClick={() => onSelect(n.level === 1 ? null : n.id)}>{n.label}</button>
      {kids(n.id).length > 0 && <ul className="tree-list">{kids(n.id).map(render)}</ul>}
    </li>
  );
  return <nav aria-label="FMEA structure" className="sheet-tree"><ul className="tree-list root">{kids(null).map(render)}</ul></nav>;
}

export function Worksheet({ snap, editable, onChange, focus }: { snap: Snapshot; editable: boolean; onChange: (s: Snapshot) => void; focus?: string }) {
  const [node, setNode] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const rows = useMemo(() => sheetRows(snap), [snap]);
  const needle = q.trim().toLowerCase();
  const shown = rows
    .filter((r) => !node || r.stepId === node || r.elementId === node)
    .filter((r) => !needle || [r.step, r.fn, r.fm, r.fc, r.risk.prevention, r.risk.detection].some((t) => t.toLowerCase().includes(needle)));
  const patch = (id: string, p: Partial<RiskRow>) => onChange({ ...snap, risks: snap.risks.map((r) => (r.id === id ? { ...r, ...p } : r)) });
  const count = (ap: string) => rows.filter((r) => r.risk.ap === ap).length;
  const focusIndex = shown.findIndex((r) => r.risk.lineageId === focus);

  return (
    <div className="sheet">
      <Tree nodes={snap.nodes} selected={node} onSelect={setNode} />
      <Stack space="space.150">
        <Inline spread="space-between" alignBlock="center" shouldWrap>
          <Inline space="space.150" alignBlock="center">
            <Text weight="medium">{rows.length} risk rows</Text>
            <Inline space="space.050" alignBlock="center"><ApLozenge ap="H" /><Badge appearance="important">{count('H')}</Badge></Inline>
            <Inline space="space.050" alignBlock="center"><ApLozenge ap="M" /><Badge>{count('M')}</Badge></Inline>
            <Inline space="space.050" alignBlock="center"><ApLozenge ap="L" /><Badge>{count('L')}</Badge></Inline>
          </Inline>
          <Textfield isCompact aria-label="Filter rows" placeholder="Filter by step, failure or control" value={q} onChange={(e) => setQ(e.currentTarget.value)} width={300} />
        </Inline>
        <div className="table-scroll">
          <DynamicTable
            highlightedRowIndex={focusIndex >= 0 ? [focusIndex] : undefined}
            emptyView={<Muted>No rows match this filter.</Muted>}
            head={{ cells: [
              { key: 'step', content: 'Process step', isSortable: true, width: 11 },
              { key: 'fn', content: 'Function', width: 11 },
              { key: 'fe', content: 'Effect (S)', width: 9 },
              { key: 'fm', content: 'Failure mode', isSortable: true, width: 9 },
              { key: 'fc', content: 'Cause', width: 10 },
              { key: 'pc', content: 'Prevention', width: 13 },
              { key: 'o', content: 'O', isSortable: true, width: 4 },
              { key: 'dc', content: 'Detection', width: 13 },
              { key: 'd', content: 'D', isSortable: true, width: 4 },
              { key: 'ap', content: 'AP', isSortable: true, width: 7 },
              { key: 'sc', content: 'Class', width: 5 },
            ] }}
            rows={shown.map(({ risk: r, ...x }) => ({
              key: r.id,
              cells: [
                { key: x.step, content: <><Text>{x.step}</Text><span className="cell-sub">{x.element}</span></> },
                { key: 'fn', content: x.fn },
                { key: 'fe', content: x.fe },
                { key: x.fm, content: x.fm },
                { key: 'fc', content: x.fc },
                { key: 'pc', content: editable ? <Textfield isCompact aria-label="Prevention control" value={r.prevention} onChange={(e) => patch(r.id, { prevention: e.currentTarget.value })} /> : r.prevention },
                { key: r.o, content: editable ? <RatingSelect label="Occurrence" value={r.o} onChange={(o) => patch(r.id, { o })} /> : <Text weight="medium">{r.o}</Text> },
                { key: 'dc', content: editable ? <Textfield isCompact aria-label="Detection control" value={r.detection} onChange={(e) => patch(r.id, { detection: e.currentTarget.value })} /> : r.detection },
                { key: r.d, content: editable ? <RatingSelect label="Detection" value={r.d} onChange={(d) => patch(r.id, { d })} /> : <Text weight="medium">{r.d}</Text> },
                { key: { H: 0, M: 1, L: 2 }[r.ap], content: <ApLozenge ap={r.ap} /> },
                { key: 'sc', content: r.specialChar ?? '' },
              ],
            }))}
          />
        </div>
        <Muted>AP comes from the Action Priority table in Settings and is recalculated when a draft is saved or approved.</Muted>
      </Stack>
    </div>
  );
}
