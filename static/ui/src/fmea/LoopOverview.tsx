import { Text } from '@atlaskit/primitives';
import { call } from '../shared/api';
import type { FmeaWithRevisions, Signal } from '../shared/types';
import { useLoad } from '../shared/ui';

// Same colours as the Risk vs reality tiles: rating contradictions first, then gaps, then open actions.
const worst = (s: Signal[]) =>
  s.some((x) => x.kind === 'O_UNDERRATED' || x.kind === 'D_OVERRATED') ? 'danger'
  : s.some((x) => x.kind === 'CP_MISSING' || x.kind === 'STALE_AFTER_CAPA') ? 'warning'
  : s.length ? 'info' : undefined;

/** One line of the loop: FMEA ratings, contradicting evidence, revisions it triggered. */
export function LoopOverview({ refresh, onGo }: { refresh: string; onGo: (tab: number) => void }) {
  const { data } = useLoad(() => Promise.all([call<FmeaWithRevisions[]>('listFmeas'), call<Signal[]>('getDashboard')]), [refresh]);
  if (!data) return null;
  const [fmeas, signals] = data;
  const revs = fmeas.flatMap((f) => f.revisions);
  const drafts = revs.filter((r) => r.status === 'draft').length;
  const fromIssues = revs.filter((r) => r.status !== 'draft' && r.sourceIssueKey).length;
  const steps = [
    { n: fmeas.length, label: fmeas.length === 1 ? 'FMEA' : 'FMEAs', sub: drafts ? `${drafts} draft awaiting approval` : 'All revisions approved', tab: 0 },
    { n: signals.length, label: 'Open signals', sub: 'Ratings contradicted by linked CAPA and NCR evidence', tab: 1, tone: worst(signals) },
    { n: fromIssues, label: 'Revisions from CAPAs', sub: 'Each one re-derived the control plan', tab: 0 },
  ];
  return (
    <ol className="loop" aria-label="Loop status">
      {steps.map((s) => (
        <li key={s.label}>
          <button type="button" className="tile" data-tone={s.tone} onClick={() => onGo(s.tab)}>
            <span className="tile-count">{s.n}</span> <Text weight="medium">{s.label}</Text>
            <span className="cell-sub">{s.sub}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}
