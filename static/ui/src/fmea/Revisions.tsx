import { useEffect, useState } from 'react';
import DynamicTable from '@atlaskit/dynamic-table';
import Heading from '@atlaskit/heading';
import Lozenge from '@atlaskit/lozenge';
import { Inline, Stack, Text } from '@atlaskit/primitives';
import { call } from '../shared/api';
import type { RowDiff } from '../../../../src/domain/diff';
import type { CpRow, Failure, Revision, RiskRow, Snapshot } from '../shared/types';
import { rowPath, sheetRows } from '../shared/rows';
import { Banner, errorText, Loading, Muted, Panel } from '../shared/ui';

type Diff = { risks: RowDiff<RiskRow>; failures: RowDiff<Failure>; cp: RowDiff<CpRow> };

const FIELD: Record<string, string> = { o: 'Occurrence', d: 'Detection', s: 'Severity', ap: 'AP', prevention: 'Prevention', detection: 'Detection control', specialChar: 'Class', text: 'Text', severity: 'Severity', evalMethod: 'Evaluation method', controlMethod: 'Control method', frequency: 'Frequency', sampleSize: 'Sample size', reactionPlan: 'Reaction plan', spec: 'Spec', characteristic: 'Characteristic' };

function Changes<T extends { lineageId: string }>({ title, diff, label }: { title: string; diff: RowDiff<T>; label: (lineageId: string) => string }) {
  const total = diff.added.length + diff.removed.length + diff.changed.length;
  return (
    <Panel>
      <Inline space="space.100" alignBlock="center"><Heading size="xsmall" as="h4">{title}</Heading><Lozenge>{`${total} change${total === 1 ? '' : 's'}`}</Lozenge></Inline>
      {total === 0 && <Muted>No changes.</Muted>}
      {diff.added.map((r) => <Inline key={`a${r.lineageId}`} space="space.100"><Lozenge appearance="success">Added</Lozenge><Text>{label(r.lineageId)}</Text></Inline>)}
      {diff.removed.map((r) => <Inline key={`r${r.lineageId}`} space="space.100"><Lozenge appearance="removed">Removed</Lozenge><Text>{label(r.lineageId)}</Text></Inline>)}
      {diff.changed.map((c) => (
        <Stack key={`c${c.lineageId}`} space="space.050">
          <Inline space="space.100"><Lozenge appearance="moved">Changed</Lozenge><Text weight="medium">{label(c.lineageId)}</Text></Inline>
          {Object.keys(c.after).map((k) => (
            <Inline key={k} space="space.100" alignBlock="center">
              <Muted>{FIELD[k] ?? k}</Muted>
              <span className="strike">{String((c.before as Record<string, unknown>)[k] ?? '-') || '-'}</span>
              <Text>→</Text>
              <Text weight="medium">{String((c.after as Record<string, unknown>)[k] ?? '-') || '-'}</Text>
            </Inline>
          ))}
        </Stack>
      ))}
    </Panel>
  );
}

export function Revisions({ revisions }: { revisions: Revision[] }) {
  const [from, setFrom] = useState(revisions.at(-2)?.id ?? '');
  const [to, setTo] = useState(revisions.at(-1)?.id ?? '');
  const [result, setResult] = useState<{ diff: Diff; a: Snapshot; b: Snapshot } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!from || !to || from === to) { setResult(null); return; }
    setResult(null);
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
  const opt = (r: Revision) => <option key={r.id} value={r.id}>{`Rev ${r.revLabel}`}</option>;

  return (
    <Stack space="space.300">
      <DynamicTable
        head={{ cells: [{ key: 'rev', content: 'Revision', width: 12 }, { key: 'status', content: 'Status', width: 14 }, { key: 'at', content: 'Approved', width: 22 }, { key: 'src', content: 'Triggered by', width: 20 }] }}
        rows={[...revisions].reverse().map((r) => ({
          key: r.id,
          cells: [
            { key: 'rev', content: <Text weight="medium">{`Rev ${r.revLabel}`}</Text> },
            { key: 'status', content: <Lozenge appearance={r.status === 'draft' ? 'inprogress' : 'success'}>{r.status}</Lozenge> },
            { key: 'at', content: r.approvedAt ? r.approvedAt.replace('T', ' ').slice(0, 16) : <Muted>-</Muted> },
            { key: 'src', content: r.sourceIssueKey ?? <Muted>Manual edit</Muted> },
          ],
        }))}
      />
      {revisions.length < 2 ? <Muted>A comparison appears once there are two revisions.</Muted> : (
        <Stack space="space.200">
          <Inline space="space.100" alignBlock="center">
            <Heading size="small" as="h3">Compare</Heading>
            <select className="select" aria-label="From revision" value={from} onChange={(e) => setFrom(e.target.value)}>{revisions.map(opt)}</select>
            <Text>→</Text>
            <select className="select" aria-label="To revision" value={to} onChange={(e) => setTo(e.target.value)}>{revisions.map(opt)}</select>
          </Inline>
          {error && <Banner kind="error">{error}</Banner>}
          {from === to ? <Muted>Pick two different revisions.</Muted> : !result && !error ? <Loading label="Comparing revisions" /> : result && (
            <>
              <Changes title="Risk rows" diff={result.diff.risks} label={riskLabel} />
              <Changes title="Control plan" diff={result.diff.cp} label={cpLabel} />
              <Changes title="Failures" diff={result.diff.failures} label={failLabel} />
            </>
          )}
        </Stack>
      )}
    </Stack>
  );
}
