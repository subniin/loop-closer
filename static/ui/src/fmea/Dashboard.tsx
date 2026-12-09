import { useState } from 'react';
import Button from '@atlaskit/button/new';
import DynamicTable from '@atlaskit/dynamic-table';
import EmptyState from '@atlaskit/empty-state';
import Heading from '@atlaskit/heading';
import Lozenge from '@atlaskit/lozenge';
import { Inline, Stack, Text } from '@atlaskit/primitives';
import { call } from '../shared/api';
import type { FmeaWithRevisions, Signal, SignalKind, Snapshot } from '../shared/types';
import { rowPath, sheetRows } from '../shared/rows';
import { Banner, Loading, Muted, useLoad } from '../shared/ui';

export const SIGNAL_TEXT: Record<SignalKind, { title: string; help: string; appearance: 'removed' | 'moved' | 'inprogress' }> = {
  O_UNDERRATED: { title: 'Occurrence underrated', help: 'Linked defects keep happening but O is low', appearance: 'removed' },
  D_OVERRATED: { title: 'Detection overrated', help: 'A defect reached the customer or escaped, yet D says detection is strong', appearance: 'removed' },
  CP_MISSING: { title: 'Missing from control plan', help: 'Special characteristic or linked defect without a control plan row', appearance: 'moved' },
  STALE_AFTER_CAPA: { title: 'Not revised after CAPA', help: 'A CAPA closed without its FMEA review', appearance: 'moved' },
  AP_HIGH_NO_ACTION: { title: 'High AP without action', help: 'Action Priority H and no open action', appearance: 'inprogress' },
};
const KINDS = Object.keys(SIGNAL_TEXT) as SignalKind[];
const TONE = { removed: 'danger', moved: 'warning', inprogress: 'info' } as const;

export function detailText(s: Signal): string {
  const d = s.detail as Record<string, unknown>;
  const hidden = d.hiddenIssues ? ` (+${d.hiddenIssues} you cannot see)` : '';
  switch (s.kind) {
    case 'O_UNDERRATED': return `${d.count} linked issues in the window, O is ${d.o}`;
    case 'D_OVERRATED': return `${(d.issueKeys as string[]).join(', ') || 'Linked issues'}${hidden} reached the customer or escaped, D is ${d.d}`;
    case 'CP_MISSING': return d.specialChar ? `Special characteristic ${d.specialChar} has no control plan row` : `${d.linked} linked issue(s), no control plan row`;
    case 'STALE_AFTER_CAPA': return `${d.issueKey ?? 'A restricted CAPA'} closed ${String(d.closedAt).slice(0, 10)} after the last approved revision`;
    case 'AP_HIGH_NO_ACTION': return `S${d.s} O${d.o} D${d.d}`;
  }
}

export function Dashboard({ onOpen }: { onOpen: (fmeaId: string, riskLineageId: string) => void }) {
  const [filter, setFilter] = useState<SignalKind | null>(null);
  const { data, error, loading, reload } = useLoad(async () => {
    const [signals, fmeas] = await Promise.all([call<Signal[]>('getDashboard'), call<FmeaWithRevisions[]>('listFmeas')]);
    const live = fmeas.filter((f) => f.currentRevisionId);
    const got = await Promise.all(live.map((f) => call<{ snapshot: Snapshot }>('getRevision', { revisionId: f.currentRevisionId })));
    const snaps = new Map<string, Snapshot>(live.map((f, i) => [f.id, got[i].snapshot]));
    return { signals, fmeas, snaps };
  }, []);
  if (error) return <Banner kind="error" title="Could not check FMEAs">{error}</Banner>;
  if (!data) return <Loading label="Checking FMEA ratings against linked CAPA and NCR evidence" />;

  const label = (s: Signal) => {
    const snap = data.snaps.get(s.fmeaId);
    const row = snap && sheetRows(snap).find((r) => r.risk.lineageId === s.riskLineageId);
    return row ? rowPath(row) : s.riskLineageId;
  };
  const title = (id: string) => data.fmeas.find((f) => f.id === id)?.title ?? id;
  const shown = data.signals.filter((s) => !filter || s.kind === filter);

  return (
    <Stack space="space.300">
      <Inline spread="space-between" alignBlock="center">
        <Stack space="space.050">
          <Heading size="medium" as="h2">Risk vs reality</Heading>
          <Muted>Rule-based checks of FMEA ratings against linked CAPA and NCR issues. Thresholds are in Settings.</Muted>
        </Stack>
        <Button isLoading={loading} onClick={() => void reload()}>Recheck</Button>
      </Inline>
      <div className="tiles" role="group" aria-label="Filter by signal">
        {KINDS.map((k) => {
          const n = data.signals.filter((s) => s.kind === k).length;
          return (
            <button key={k} type="button" className="tile" data-zero={n === 0 || undefined} data-tone={n ? TONE[SIGNAL_TEXT[k].appearance] : undefined} aria-pressed={filter === k} onClick={() => setFilter(filter === k ? null : k)} title={SIGNAL_TEXT[k].help}>
              <div className="tile-count">{n}</div>
              <Text size="small" color="color.text.subtle">{SIGNAL_TEXT[k].title}</Text>
            </button>
          );
        })}
      </div>
      {data.signals.length === 0 ? (
        <EmptyState header="No contradictions found" description="Every FMEA rating is consistent with the linked CAPA and NCR evidence. Link more issues from the Loop Closer panel on a work item." headingLevel={3} />
      ) : (
        <div className="table-scroll"><DynamicTable
          emptyView={<Muted>No signals of this kind.</Muted>}
          head={{ cells: [
            { key: 'kind', content: 'Signal', isSortable: true, width: 18 },
            { key: 'fmea', content: 'FMEA', width: 16 },
            { key: 'row', content: 'Row', width: 26 },
            { key: 'why', content: 'Why', width: 30 },
            { key: 'open', content: '', width: 10 },
          ] }}
          rows={shown.map((s, i) => ({
            key: `${s.kind}-${s.riskLineageId}-${i}`,
            cells: [
              { key: s.kind, content: <Lozenge appearance={SIGNAL_TEXT[s.kind].appearance}>{SIGNAL_TEXT[s.kind].title}</Lozenge> },
              { key: 'fmea', content: title(s.fmeaId) },
              { key: 'row', content: <Text weight="medium">{label(s)}</Text> },
              { key: 'why', content: detailText(s) },
              { key: 'open', content: <Button appearance="subtle" spacing="compact" onClick={() => onOpen(s.fmeaId, s.riskLineageId)}>Open row</Button> },
            ],
          }))}
        /></div>
      )}
    </Stack>
  );
}
