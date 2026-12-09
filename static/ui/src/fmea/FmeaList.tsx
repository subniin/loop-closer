import { useState } from 'react';
import Button from '@atlaskit/button/new';
import DynamicTable from '@atlaskit/dynamic-table';
import EmptyState from '@atlaskit/empty-state';
import Heading from '@atlaskit/heading';
import Lozenge from '@atlaskit/lozenge';
import Textfield from '@atlaskit/textfield';
import TextArea from '@atlaskit/textarea';
import { Box, Inline, Stack, Text } from '@atlaskit/primitives';
import { call } from '../shared/api';
import type { FmeaWithRevisions } from '../shared/types';
import { Action, Banner, errorText, Muted, NoticeBanner, Panel, type Notice, useLoad } from '../shared/ui';

const TEMPLATE_P = 'Process Step,Work Element,Function,Failure Effect,S,Failure Mode,Failure Cause,Prevention Control,O,Detection Control,D,Special Characteristic';
const TEMPLATE_D = 'Subsystem,Component,Function,Failure Effect,S,Failure Mode,Failure Cause,Prevention Control,O,Detection Control,D,Special Characteristic';

export function FmeaList({ onOpen }: { onOpen: (fmeaId: string) => void }) {
  const { data, error, loading, reload } = useLoad(() => call<FmeaWithRevisions[]>('listFmeas'), []);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const loadExample = async () => {
    try {
      const r = await call<{ fmeaId: string }>('loadSample');
      setNotice({ kind: 'success', text: 'Example PFMEA loaded as draft Rev A. Review it, then approve.' });
      await reload();
      onOpen(r.fmeaId);
    } catch (e) { setNotice({ kind: 'error', text: errorText(e) }); }
  };

  if (error) return <Banner kind="error" title="Could not load FMEAs">{error}</Banner>;
  const empty = !loading && data?.length === 0;

  return (
    <Stack space="space.300">
      <NoticeBanner notice={notice} />
      {empty && !importing ? (
        <EmptyState
          header="Keep your FMEAs in step with real defects"
          description="Import a PFMEA or DFMEA, link CAPAs and NCRs to its rows, and approve evidence-based revisions before a CAPA can close."
          headingLevel={2}
          primaryAction={<Action kind="primary" onClick={loadExample}>Load example FMEA</Action>}
          secondaryAction={<Button onClick={() => setImporting(true)}>Import CSV</Button>}
        />
      ) : (
        <>
          <Inline spread="space-between" alignBlock="center">
            <Heading size="medium" as="h2">FMEAs</Heading>
            {!importing && <Button onClick={() => setImporting(true)}>Import CSV</Button>}
          </Inline>
          <DynamicTable
            isLoading={loading}
            head={{ cells: [
              { key: 'title', content: 'Title', isSortable: true, width: 40 },
              { key: 'type', content: 'Type', width: 12 },
              { key: 'rev', content: 'Current revision', width: 22 },
              { key: 'drafts', content: 'Drafts', width: 10 },
              { key: 'open', content: '', width: 16 },
            ] }}
            rows={(data ?? []).map((f) => {
              const cur = f.revisions.find((r) => r.id === f.currentRevisionId);
              const drafts = f.revisions.filter((r) => r.status === 'draft').length;
              return {
                key: f.id,
                cells: [
                  { key: f.title, content: <Text weight="medium">{f.title}</Text> },
                  { key: 'type', content: <Lozenge appearance="new">{f.type === 'P' ? 'PFMEA' : 'DFMEA'}</Lozenge> },
                  { key: 'rev', content: cur ? <Text>Rev {cur.revLabel} <Muted>approved {cur.approvedAt?.slice(0, 10)}</Muted></Text> : <Lozenge appearance="inprogress">Awaiting first approval</Lozenge> },
                  { key: 'drafts', content: drafts ? <Lozenge>{`${drafts} draft`}</Lozenge> : '' },
                  { key: 'open', content: <Button appearance="subtle" onClick={() => onOpen(f.id)}>Open</Button> },
                ],
              };
            })}
          />
        </>
      )}
      {importing && <ImportPanel onDone={async (fmeaId, n) => { setImporting(false); setNotice(n); await reload(); if (fmeaId) onOpen(fmeaId); }} onCancel={() => setImporting(false)} />}
    </Stack>
  );
}

function ImportPanel({ onDone, onCancel }: { onDone: (fmeaId: string | null, n: Notice) => Promise<void>; onCancel: () => void }) {
  const [title, setTitle] = useState('');
  const [csv, setCsv] = useState('');
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    try {
      const r = await call<{ fmeaId: string; warnings: string[] }>('importCsv', { title: title.trim(), csvText: csv });
      await onDone(r.fmeaId, r.warnings.length
        ? { kind: 'warning', title: `Imported with ${r.warnings.length} skipped row(s)`, text: r.warnings.join(' · ') }
        : { kind: 'success', text: 'Imported as draft Rev A. Review it, then approve.' });
    } catch (e) { setError(errorText(e)); }
  };
  return (
    <Panel>
      <Heading size="small" as="h3">Import FMEA from CSV</Heading>
      <Stack space="space.050">
        <label htmlFor="imp-title"><Text weight="medium">Title</Text></label>
        <Textfield id="imp-title" value={title} onChange={(e) => setTitle(e.currentTarget.value)} placeholder="e.g. Caliper machining" />
      </Stack>
      <Stack space="space.050">
        <label htmlFor="imp-file"><Text weight="medium">CSV file</Text></label>
        <input id="imp-file" className="file-input" type="file" accept=".csv,text/csv" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsv(await f.text()); }} />
        <Muted>Or paste the CSV below. The first line decides PFMEA or DFMEA. One row per failure mode and cause; S, O, D are whole numbers 1 to 10.</Muted>
      </Stack>
      <Stack space="space.050">
        <label htmlFor="imp-text"><Text weight="medium">CSV text</Text></label>
        <TextArea id="imp-text" value={csv} onChange={(e) => setCsv(e.currentTarget.value)} minimumRows={4} resize="vertical" />
      </Stack>
      <details>
        <summary><Text size="small">Column headers</Text></summary>
        <Box paddingBlockStart="space.100"><pre className="cell-sub">{`PFMEA\n${TEMPLATE_P}\n\nDFMEA\n${TEMPLATE_D}`}</pre></Box>
      </details>
      {error && <Banner kind="error">{error}</Banner>}
      <Inline space="space.100">
        <Action kind="primary" disabled={!title.trim() || !csv.trim()} onClick={submit}>Import</Action>
        <Button appearance="subtle" onClick={onCancel}>Cancel</Button>
      </Inline>
    </Panel>
  );
}
