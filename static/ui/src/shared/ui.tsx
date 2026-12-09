import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Button from '@atlaskit/button/new';
import Lozenge from '@atlaskit/lozenge';
import SectionMessage from '@atlaskit/section-message';
import Spinner from '@atlaskit/spinner';
import { Box, Inline, Stack, Text, xcss } from '@atlaskit/primitives';
import type { ApiError } from './api';

/** Load data once and on demand; keeps error text for display. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    setLoading(true);
    try { setData(await load()); setError(null); } catch (e) { setError(errorText(e)); } finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { void reload(); }, [reload]);
  return { data, error, loading, reload, setData };
}

export function errorText(e: unknown): string {
  const err = e as ApiError;
  return err.errors?.length ? err.errors.join(' · ') : err.message ?? String(e);
}

const APPEARANCE = { error: 'error', warning: 'warning', success: 'success', info: 'information' } as const;
export type Notice = { kind: keyof typeof APPEARANCE; text: string; title?: string };

/** Inline status message (Atlaskit SectionMessage). */
export function Banner({ kind, title, children, actions }: { kind: Notice['kind']; title?: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <SectionMessage appearance={APPEARANCE[kind]} title={title}>
      <Stack space="space.100">
        {children && <Text as="p">{children}</Text>}
        {actions && <Inline space="space.100">{actions}</Inline>}
      </Stack>
    </SectionMessage>
  );
}

export const NoticeBanner = ({ notice }: { notice: Notice | null }) => (notice ? <Banner kind={notice.kind} title={notice.title}>{notice.text}</Banner> : null);

export function ApLozenge({ ap }: { ap: string }) {
  const appearance = ap === 'H' ? 'removed' : ap === 'M' ? 'moved' : 'success';
  return <Lozenge appearance={appearance} isBold={ap === 'H'}>{`AP ${ap}`}</Lozenge>;
}

const ratingStyles = xcss({ display: 'inline-block' });
/** Compact 1-10 rating picker; native select keeps dense tables fast. */
export function RatingSelect({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <Box xcss={ratingStyles}>
      <select className="rating" aria-label={label} value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
      </select>
    </Box>
  );
}

/** Button that shows a spinner while its async action runs. */
export function Action({ onClick, children, kind = 'default', disabled, compact }: { onClick: () => Promise<unknown> | void; children: ReactNode; kind?: 'primary' | 'default' | 'danger' | 'subtle' | 'warning'; disabled?: boolean; compact?: boolean }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button appearance={kind} isDisabled={disabled} isLoading={busy} spacing={compact ? 'compact' : 'default'}
      onClick={async () => { setBusy(true); try { await onClick(); } finally { setBusy(false); } }}>
      {children}
    </Button>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <Box padding="space.400">
      <Inline space="space.100" alignBlock="center"><Spinner size="medium" label={label} /><Text color="color.text.subtle">{label}</Text></Inline>
    </Box>
  );
}

const panelStyles = xcss({ borderColor: 'color.border', borderStyle: 'solid', borderWidth: 'border.width', borderRadius: 'radius.large', padding: 'space.200', backgroundColor: 'elevation.surface' });
/** Bordered section used for grouped content. */
export function Panel({ children }: { children: ReactNode }) {
  return <Box xcss={panelStyles}><Stack space="space.150">{children}</Stack></Box>;
}

export const Muted = ({ children }: { children: ReactNode }) => <Text size="small" color="color.text.subtle">{children}</Text>;
