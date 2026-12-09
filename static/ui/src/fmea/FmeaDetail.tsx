import { useEffect, useState } from 'react';
import Button from '@atlaskit/button/new';
import Heading from '@atlaskit/heading';
import Lozenge from '@atlaskit/lozenge';
import Tabs, { Tab, TabList, TabPanel } from '@atlaskit/tabs';
import { Box, Inline, Stack, xcss } from '@atlaskit/primitives';

const fullWidth = xcss({ width: '100%' });
import { call } from '../shared/api';
import type { FmeaWithRevisions, Revision, Snapshot } from '../shared/types';
import { Action, Banner, errorText, Loading, Muted, NoticeBanner, type Notice, useLoad } from '../shared/ui';
import { Worksheet } from './Worksheet';
import { ControlPlan } from './ControlPlan';
import { Revisions } from './Revisions';

const revOption = (r: Revision, currentId: string | null) =>
  `Rev ${r.revLabel} · ${r.id === currentId ? 'current' : r.status}${r.sourceIssueKey ? ` · from ${r.sourceIssueKey}` : ''}`;

export function FmeaDetail({ fmeaId, focus, onBack }: { fmeaId: string; focus?: string; onBack: () => void }) {
  const list = useLoad(() => call<FmeaWithRevisions[]>('listFmeas'), [fmeaId]);
  const fmea = list.data?.find((f) => f.id === fmeaId);
  const [revId, setRevId] = useState<string | null>(null);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  // Default to the newest draft, else the current approved revision.
  useEffect(() => {
    if (!fmea || revId) return;
    const draft = [...fmea.revisions].reverse().find((r) => r.status === 'draft');
    setRevId(draft?.id ?? fmea.currentRevisionId ?? fmea.revisions.at(-1)?.id ?? null);
  }, [fmea, revId]);

  useEffect(() => {
    if (!revId) return;
    setSnap(null); setDirty(false);
    call<{ snapshot: Snapshot }>('getRevision', { revisionId: revId }).then((r) => setSnap(r.snapshot), (e) => setNotice({ kind: 'error', text: errorText(e) }));
  }, [revId]);

  if (list.error) return <Banner kind="error" title="Could not load this FMEA">{list.error}</Banner>;
  if (!fmea) return <Loading label="Loading FMEA" />;
  const rev = fmea.revisions.find((r) => r.id === revId);
  const editable = rev?.status === 'draft';
  const edit = (s: Snapshot) => { setSnap(s); setDirty(true); };

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); setNotice({ kind: 'success', text: ok }); } catch (e) { setNotice({ kind: e && (e as { type?: string }).type === 'conflict' ? 'warning' : 'error', text: errorText(e) }); }
  };
  const reloadRev = async () => setSnap((await call<{ snapshot: Snapshot }>('getRevision', { revisionId: revId })).snapshot);
  const save = () => run(async () => { await call('saveDraft', { revisionId: revId, snapshot: snap }); setDirty(false); await reloadRev(); }, 'Draft saved. AP recalculated.');
  const approve = () => run(async () => {
    if (dirty) await call('saveDraft', { revisionId: revId, snapshot: snap });
    await call('approveDraft', { revisionId: revId });
    await list.reload(); setRevId(null);
  }, `Rev ${rev?.revLabel} approved. The control plan was re-derived.`);
  const newDraft = () => run(async () => { const id = await call<string>('createDraft', { fmeaId }); await list.reload(); setRevId(id); }, 'New draft created from the current revision.');

  return (
    <Stack space="space.200">
      <Inline spread="space-between" alignBlock="center" shouldWrap>
        <Inline space="space.100" alignBlock="center">
          <Button appearance="subtle" onClick={onBack}>← All FMEAs</Button>
          <Heading size="medium" as="h2">{fmea.title}</Heading>
          <Lozenge appearance="new">{fmea.type === 'P' ? 'PFMEA' : 'DFMEA'}</Lozenge>
          {rev && <Lozenge appearance={editable ? 'inprogress' : 'success'}>{editable ? 'Draft' : rev.id === fmea.currentRevisionId ? 'Current' : 'Approved'}</Lozenge>}
        </Inline>
        <Inline space="space.100" alignBlock="center">
          <label htmlFor="rev"><Muted>Revision</Muted></label>
          <select id="rev" className="rating" value={revId ?? ''} onChange={(e) => setRevId(e.target.value)}>
            {[...fmea.revisions].reverse().map((r) => <option key={r.id} value={r.id}>{revOption(r, fmea.currentRevisionId)}</option>)}
          </select>
          {editable ? (
            <>
              <Action disabled={!dirty} onClick={save}>Save draft</Action>
              <Action kind="primary" onClick={approve}>{`Approve Rev ${rev?.revLabel}`}</Action>
            </>
          ) : <Action onClick={newDraft} disabled={!fmea.currentRevisionId}>New draft</Action>}
        </Inline>
      </Inline>
      {editable && <Banner kind="info">This is a draft. Edit controls and ratings, then approve. Approved revisions are read-only and kept for audit.</Banner>}
      <NoticeBanner notice={notice} />
      <Tabs id="fmea-detail">
        <TabList>
          <Tab>Worksheet</Tab>
          <Tab>Control plan</Tab>
          <Tab>Revisions</Tab>
        </TabList>
        <TabPanel><Box paddingBlockStart="space.200" xcss={fullWidth}>{snap ? <Worksheet snap={snap} editable={editable} onChange={edit} focus={focus} /> : <Loading label="Loading worksheet" />}</Box></TabPanel>
        <TabPanel><Box paddingBlockStart="space.200" xcss={fullWidth}>{!snap ? <Loading label="Loading control plan" /> : fmea.type === 'P' ? <ControlPlan snap={snap} editable={editable} onChange={edit} /> : <Muted>Control plans are derived from PFMEAs only.</Muted>}</Box></TabPanel>
        <TabPanel><Box paddingBlockStart="space.200" xcss={fullWidth}><Revisions revisions={fmea.revisions} /></Box></TabPanel>
      </Tabs>
    </Stack>
  );
}
