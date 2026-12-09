import { useState } from 'react';
import { FmeaList } from './FmeaList';
import { FmeaDetail } from './FmeaDetail';
import { Dashboard } from './Dashboard';
import { Settings } from './Settings';

type Tab = 'fmeas' | 'dashboard' | 'settings';

export function App() {
  const [tab, setTab] = useState<Tab>('fmeas');
  const [open, setOpen] = useState<{ fmeaId: string; riskLineageId?: string } | null>(null);
  const go = (t: Tab) => { setTab(t); setOpen(null); };
  return (
    <main style={{ padding: '0 16px 24px' }}>
      <nav className="tabs" role="tablist">
        {(['fmeas', 'dashboard', 'settings'] as Tab[]).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t && !open} onClick={() => go(t)}>
            {t === 'fmeas' ? 'FMEAs' : t === 'dashboard' ? 'Risk vs reality' : 'Settings'}
          </button>
        ))}
      </nav>
      {open ? <FmeaDetail fmeaId={open.fmeaId} focus={open.riskLineageId} onBack={() => setOpen(null)} />
        : tab === 'fmeas' ? <FmeaList onOpen={(fmeaId) => setOpen({ fmeaId })} />
        : tab === 'dashboard' ? <Dashboard onOpen={(fmeaId, riskLineageId) => setOpen({ fmeaId, riskLineageId })} />
        : <Settings />}
    </main>
  );
}
