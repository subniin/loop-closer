import { computeSignals } from '../domain/signals';
import { DEFAULT_SIGNAL_CONFIG, type SignalConfig, type Signal } from '../domain/types';
import type { Deps } from './deps';
import { mustFmea } from './fmeaService';

export const signalConfig = (deps: Deps) => deps.store.getConfig<SignalConfig>('signalConfig', DEFAULT_SIGNAL_CONFIG);

/** Recompute and cache the "risk vs reality" signals of one FMEA. */
export async function recompute(deps: Deps, fmeaId: string, now = deps.now()): Promise<Signal[]> {
  const f = await mustFmea(deps, fmeaId);
  if (!f.currentRevisionId) { await deps.store.replaceSignals(fmeaId, []); return []; }
  const links = await deps.store.listLinksByFmea(fmeaId);
  const capaKeys = [...new Set(links.filter((l) => l.kind === 'CAPA').map((l) => l.issueKey))];
  const resolved = await deps.jira.getResolution(capaKeys);
  const withClose = links.map((l) => {
    const r = resolved[l.issueKey];
    return { ...l, closedAt: r ? new Date(r).toISOString() : null };
  });
  const approvedAt = (await deps.store.listRevisions(fmeaId)).map((r) => r.approvedAt).filter((x): x is string => !!x).sort();
  const snap = await deps.store.readSnapshot(f.currentRevisionId);
  const signals = computeSignals(fmeaId, snap, withClose, approvedAt.at(-1) ?? null, now, await signalConfig(deps));
  await deps.store.replaceSignals(fmeaId, signals);
  return signals;
}
