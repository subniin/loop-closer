import { useEffect, useState } from 'react';
import Button from '@atlaskit/button/new';
import DynamicTable from '@atlaskit/dynamic-table';
import Heading from '@atlaskit/heading';
import Textfield from '@atlaskit/textfield';
import { Grid, Inline, Stack, Text } from '@atlaskit/primitives';
import { call } from '../shared/api';
import type { ApRule, SignalConfig } from '../shared/types';
import { Action, Banner, errorText, Loading, Muted, NoticeBanner, Panel, type Notice, useLoad } from '../shared/ui';

type Roles = { read: string[]; write: string[]; approve: string[] };
type Config = { apRules: ApRule[]; apLabel: string; signalConfig: SignalConfig; roles: Roles };
const num = (v: string, max = 10) => Math.max(1, Math.min(max, Math.round(Number(v) || 1)));

function Field({ id, label, help, children }: { id: string; label: string; help?: string; children: React.ReactNode }) {
  return (
    <Stack space="space.050">
      <label htmlFor={id}><Text weight="medium">{label}</Text></label>
      {children}
      {help && <Muted>{help}</Muted>}
    </Stack>
  );
}

export function Settings() {
  const { data, error } = useLoad(() => call<Config>('getConfig'), []);
  const [cfg, setCfg] = useState<Config | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  useEffect(() => { if (data) setCfg(data); }, [data]);
  if (error) return <Banner kind="error" title="Could not load settings">{error}</Banner>;
  if (!cfg) return <Loading label="Loading settings" />;

  const save = (key: keyof Config, value: unknown, what: string) => async () => {
    try { await call('saveConfig', { key, value }); setNotice({ kind: 'success', text: `${what} saved.` }); } catch (e) { setNotice({ kind: 'error', text: errorText(e) }); }
  };
  const setRule = (i: number, p: Partial<ApRule>) => setCfg({ ...cfg, apRules: cfg.apRules.map((r, j) => (j === i ? { ...r, ...p } : r)) });
  const THRESHOLDS: [keyof SignalConfig, string, string, number][] = [
    ['windowDays', 'Evidence window', 'Days of linked issues counted.', 365],
    ['minCount', 'Issues that flag occurrence', 'Linked issues in the window that make a low O suspicious.', 50],
    ['oUnderratedMax', 'Flag O at or below', 'Occurrence ratings considered low.', 10],
    ['dOverratedMax', 'Flag D at or below', 'Detection ratings that claim strong detection.', 10],
  ];

  return (
    <Stack space="space.300">
      <NoticeBanner notice={notice} />
      <Panel>
        <Heading size="small" as="h3">Action Priority table</Heading>
        <Banner kind="warning">{`${cfg.apLabel}. Rules are checked top to bottom; the first rule whose S, O and D minimums are all met sets the AP.`}</Banner>
        <DynamicTable
          head={{ cells: [{ key: 's', content: 'S at least' }, { key: 'o', content: 'O at least' }, { key: 'd', content: 'D at least' }, { key: 'ap', content: 'AP' }, { key: 'x', content: '' }] }}
          rows={cfg.apRules.map((r, i) => ({
            key: String(i),
            cells: [
              ...(['sMin', 'oMin', 'dMin'] as const).map((k) => ({ key: k, content: <Textfield isCompact type="number" min={1} max={10} aria-label={`Rule ${i + 1} ${k}`} value={String(r[k])} onChange={(e) => setRule(i, { [k]: num(e.currentTarget.value) })} width={80} /> })),
              { key: 'ap', content: <select className="rating" aria-label={`Rule ${i + 1} AP`} value={r.ap} onChange={(e) => setRule(i, { ap: e.target.value as ApRule['ap'] })}><option>H</option><option>M</option><option>L</option></select> },
              { key: 'x', content: <Button appearance="subtle" spacing="compact" onClick={() => setCfg({ ...cfg, apRules: cfg.apRules.filter((_, j) => j !== i) })}>Remove</Button> },
            ],
          }))}
        />
        <Inline space="space.100">
          <Button onClick={() => setCfg({ ...cfg, apRules: [...cfg.apRules, { sMin: 1, oMin: 1, dMin: 1, ap: 'L' }] })}>Add rule</Button>
          <Action kind="primary" onClick={save('apRules', cfg.apRules, 'AP table')}>Save AP table</Action>
        </Inline>
      </Panel>
      <Panel>
        <Heading size="small" as="h3">Risk vs reality thresholds</Heading>
        <Grid templateColumns="repeat(auto-fit, minmax(220px, 1fr))" gap="space.200">
          {THRESHOLDS.map(([k, l, h, max]) => (
            <Field key={k} id={`t-${k}`} label={l} help={h}>
              <Textfield id={`t-${k}`} isCompact type="number" min={1} max={max} value={String(cfg.signalConfig[k])} onChange={(e) => setCfg({ ...cfg, signalConfig: { ...cfg.signalConfig, [k]: num(e.currentTarget.value, max) } })} />
            </Field>
          ))}
        </Grid>
        <Inline><Action kind="primary" onClick={save('signalConfig', cfg.signalConfig, 'Thresholds')}>Save thresholds</Action></Inline>
      </Panel>
      <Panel>
        <Heading size="small" as="h3">Rovo search</Heading>
        <Muted>Approved FMEA rows are indexed in Teamwork Graph so Rovo Search and Chat can find them. An admin connects “Loop Closer FMEA” once under Atlassian Administration, Connectors. Rows are not indexed while reading is restricted to groups.</Muted>
        <Inline>
          <Action onClick={async () => {
            try {
              const r = await call<{ connected: boolean }>('publishAll');
              setNotice(r.connected ? { kind: 'success', text: 'Current revisions sent to Teamwork Graph.' } : { kind: 'warning', text: 'Not connected yet. Ask an admin to connect the Loop Closer FMEA connector.' });
            } catch (e) { setNotice({ kind: 'error', text: errorText(e) }); }
          }}>Re-index approved FMEAs</Action>
        </Inline>
      </Panel>
      <Panel>
        <Heading size="small" as="h3">Permissions</Heading>
        <Muted>Jira group names, comma separated. Empty means every licensed user. Site and Jira admins always pass.</Muted>
        <Grid templateColumns="repeat(auto-fit, minmax(260px, 1fr))" gap="space.200">
          {([['read', 'Can view FMEAs'], ['write', 'Can edit and link'], ['approve', 'Can approve revisions']] as const).map(([k, l]) => (
            <Field key={k} id={`role-${k}`} label={l}>
              <Textfield id={`role-${k}`} isCompact value={cfg.roles[k].join(', ')} placeholder="Everyone" onChange={(e) => setCfg({ ...cfg, roles: { ...cfg.roles, [k]: e.currentTarget.value.split(',').map((s) => s.trim()).filter(Boolean) } })} />
            </Field>
          ))}
        </Grid>
        <Inline><Action kind="primary" onClick={save('roles', cfg.roles, 'Permissions')}>Save permissions</Action></Inline>
      </Panel>
    </Stack>
  );
}
