import { useEffect, useState } from 'react';
import Button from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import Heading from '@atlaskit/heading';
import Lozenge from '@atlaskit/lozenge';
import TextArea from '@atlaskit/textarea';
import { Grid, Inline, Stack, Text } from '@atlaskit/primitives';
import { Action, Muted, Panel } from '../shared/ui';

export interface EightD { problem: string; rootCause: string; actions: string; origin: 'customer' | 'internal' | 'supplier'; escaped: boolean; kind: 'CAPA' | 'NCR' | 'complaint' }
const EMPTY: EightD = { problem: '', rootCause: '', actions: '', origin: 'internal', escaped: false, kind: 'CAPA' };
const KIND_HELP: Record<EightD['kind'], string> = {
  CAPA: 'Corrective action. Closing waits for an FMEA review.',
  NCR: 'Nonconformance. Counts as evidence only.',
  complaint: 'Customer complaint. Counts as evidence only.',
};

export function EightDForm({ value, onSave }: { value: EightD | null; onSave: (e: EightD) => Promise<void> }) {
  const [open, setOpen] = useState(!value);
  const [e, setE] = useState<EightD>(value ?? EMPTY);
  useEffect(() => { setE(value ?? EMPTY); setOpen(!value); }, [value]);

  if (!open) {
    return (
      <Panel>
        <Inline spread="space-between" alignBlock="center" space="space.100" shouldWrap>
          <Inline space="space.100" alignBlock="center" shouldWrap>
            <Heading size="xsmall" as="h3">8D summary</Heading>
            <Lozenge appearance={e.kind === 'CAPA' ? 'new' : 'default'}>{e.kind}</Lozenge>
            <Lozenge>{e.origin}</Lozenge>
            {e.escaped && <Lozenge appearance="removed">escaped</Lozenge>}
          </Inline>
          <Button appearance="subtle" spacing="compact" onClick={() => setOpen(true)}>Edit</Button>
        </Inline>
        <Stack space="space.050">
          <Muted>D4 root cause</Muted>
          <Text>{e.rootCause || '-'}</Text>
        </Stack>
      </Panel>
    );
  }
  const area = (id: keyof EightD, label: string, help?: string) => (
    <Stack space="space.050">
      <label htmlFor={`8d-${id}`}><Text weight="medium">{label}</Text></label>
      <TextArea id={`8d-${id}`} value={String(e[id])} onChange={(x) => setE({ ...e, [id]: x.currentTarget.value })} minimumRows={2} resize="vertical" />
      {help && <Muted>{help}</Muted>}
    </Stack>
  );
  return (
    <Panel>
      <Heading size="xsmall" as="h3">8D summary</Heading>
      <Grid templateColumns="repeat(auto-fit, minmax(160px, 1fr))" gap="space.150">
        <Stack space="space.050">
          <label htmlFor="8d-kind"><Text weight="medium">Issue kind</Text></label>
          <select id="8d-kind" className="select" value={e.kind} onChange={(x) => setE({ ...e, kind: x.target.value as EightD['kind'] })}>
            <option value="CAPA">CAPA</option><option value="NCR">NCR</option><option value="complaint">Complaint</option>
          </select>
          <Muted>{KIND_HELP[e.kind]}</Muted>
        </Stack>
        <Stack space="space.050">
          <label htmlFor="8d-origin"><Text weight="medium">Found by</Text></label>
          <select id="8d-origin" className="select" value={e.origin} onChange={(x) => setE({ ...e, origin: x.target.value as EightD['origin'] })}>
            <option value="customer">Customer</option><option value="internal">Internal</option><option value="supplier">Supplier</option>
          </select>
        </Stack>
        <Stack space="space.050">
          <Text weight="medium">Detection</Text>
          <Checkbox label="Escaped our detection controls" isChecked={e.escaped} onChange={(x) => setE({ ...e, escaped: x.currentTarget.checked })} />
        </Stack>
      </Grid>
      {area('problem', 'D2 problem')}
      {area('rootCause', 'D4 root cause', 'Used to find the matching FMEA failure cause.')}
      {area('actions', 'D5 and D6 corrective actions', 'Becomes the basis for new prevention or detection controls.')}
      <Inline space="space.100">
        <Action kind="primary" onClick={async () => { await onSave(e); setOpen(false); }}>Save 8D</Action>
        {value && <Button appearance="subtle" onClick={() => { setE(value); setOpen(false); }}>Cancel</Button>}
      </Inline>
    </Panel>
  );
}
