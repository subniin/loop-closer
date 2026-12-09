import { useCallback, useEffect, useState, type ReactNode } from 'react';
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

export function Banner({ kind, children }: { kind: 'error' | 'warning' | 'success' | 'info'; children: ReactNode }) {
  return <div className={`banner banner-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</div>;
}

export function Lozenge({ tone, children }: { tone: 'red' | 'yellow' | 'green' | 'grey' | 'blue'; children: ReactNode }) {
  return <span className={`lozenge lozenge-${tone}`}>{children}</span>;
}

export const apTone = (ap: string) => (ap === 'H' ? 'red' : ap === 'M' ? 'yellow' : 'green');

export function RatingSelect({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
    </select>
  );
}

/** Button that disables itself while its async action runs. */
export function Action({ onClick, children, kind = 'default', disabled }: { onClick: () => Promise<unknown> | void; children: ReactNode; kind?: 'primary' | 'default' | 'danger' | 'subtle'; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className={`btn btn-${kind}`} disabled={busy || disabled}
      onClick={async () => { setBusy(true); try { await onClick(); } finally { setBusy(false); } }}>
      {busy ? '…' : children}
    </button>
  );
}
