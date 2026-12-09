import DynamicTable from '@atlaskit/dynamic-table';
import EmptyState from '@atlaskit/empty-state';
import Lozenge from '@atlaskit/lozenge';
import Textfield from '@atlaskit/textfield';
import Tooltip from '@atlaskit/tooltip';
import { Inline, Stack, Text } from '@atlaskit/primitives';
import type { CpRow, Snapshot } from '../shared/types';
import { Muted } from '../shared/ui';

const EDITABLE: [keyof CpRow, string][] = [['spec', 'Spec / tolerance'], ['evalMethod', 'Evaluation method'], ['sampleSize', 'Sample size'], ['frequency', 'Frequency'], ['controlMethod', 'Control method'], ['reactionPlan', 'Reaction plan']];

export function ControlPlan({ snap, editable, onChange }: { snap: Snapshot; editable: boolean; onChange: (s: Snapshot) => void }) {
  const step = (id: string) => snap.nodes.find((n) => n.id === id)?.label ?? '';
  const patch = (row: CpRow, field: keyof CpRow, value: string) => onChange({
    ...snap,
    cp: snap.cp.map((c) => (c.id === row.id ? { ...c, [field]: value, userEdited: c.userEdited.includes(field) ? c.userEdited : [...c.userEdited, field] } : c)),
  });
  if (!snap.cp.length) return <EmptyState header="No control plan yet" description="The control plan is derived from the PFMEA's controls and special characteristics when a revision is approved." headingLevel={3} />;
  return (
    <Stack space="space.150">
      <div className="table-scroll">
        <DynamicTable
          head={{ cells: [
            { key: 'step', content: 'Process step', isSortable: true, width: 11 },
            { key: 'char', content: 'Characteristic', width: 13 },
            { key: 'class', content: 'Class', width: 5 },
            ...EDITABLE.map(([k, l]) => ({ key: String(k), content: l, width: k === 'controlMethod' ? 18 : 10 })),
          ] }}
          rows={snap.cp.map((c) => ({
            key: c.id,
            cells: [
              { key: step(c.stepNodeId), content: step(c.stepNodeId) },
              { key: 'char', content: <Text weight="medium">{c.characteristic}</Text> },
              { key: 'class', content: c.specialChar ? <Lozenge appearance={c.specialChar === 'CC' ? 'removed' : 'moved'}>{c.specialChar}</Lozenge> : '' },
              ...EDITABLE.map(([f, l]) => ({
                key: String(f),
                content: editable
                  ? <Textfield isCompact aria-label={l} value={String(c[f] ?? '')} onChange={(e) => patch(c, f, e.currentTarget.value)} />
                  : <Inline space="space.050" alignBlock="center">{String(c[f] ?? '') || <Muted>-</Muted>}{c.userEdited.includes(f) && <Tooltip content="Edited by hand; kept when the plan is re-derived"><Lozenge>edited</Lozenge></Tooltip>}</Inline>,
              })),
            ],
          }))}
        />
      </div>
      <Muted>Fields edited by hand are kept when the plan is re-derived from the PFMEA.</Muted>
    </Stack>
  );
}
