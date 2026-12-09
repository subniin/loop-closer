import { useState } from 'react';
import Tabs, { Tab, TabList, TabPanel } from '@atlaskit/tabs';
import { Box, xcss } from '@atlaskit/primitives';

const fullWidth = xcss({ width: '100%' });
import { FmeaList } from './FmeaList';
import { FmeaDetail } from './FmeaDetail';
import { Dashboard } from './Dashboard';
import { Settings } from './Settings';
import { ErrorBoundary } from '../shared/ErrorBoundary';
import { LoopOverview } from './LoopOverview';

export function App() {
  const [tab, setTab] = useState(0);
  const [open, setOpen] = useState<{ fmeaId: string; riskLineageId?: string } | null>(null);
  return (
    <main className="page">
      <LoopOverview refresh={`${tab}:${open?.fmeaId ?? ''}`}onGo={(i) => { setTab(i); setOpen(null); }} />
      <Tabs id="loop-closer-main" selected={tab} onChange={(i) => { setTab(i); setOpen(null); }}>
        <TabList>
          <Tab>FMEAs</Tab>
          <Tab>Risk vs reality</Tab>
          <Tab>Settings</Tab>
        </TabList>
        <TabPanel>
          <Box paddingBlockStart="space.200" xcss={fullWidth}>
            {open ? <ErrorBoundary><FmeaDetail fmeaId={open.fmeaId} focus={open.riskLineageId} onBack={() => setOpen(null)} /></ErrorBoundary> : <FmeaList onOpen={(fmeaId) => setOpen({ fmeaId })} />}
          </Box>
        </TabPanel>
        <TabPanel>
          <Box paddingBlockStart="space.200" xcss={fullWidth}><Dashboard onOpen={(fmeaId, riskLineageId) => { setOpen({ fmeaId, riskLineageId }); setTab(0); }} /></Box>
        </TabPanel>
        <TabPanel>
          <Box paddingBlockStart="space.200" xcss={fullWidth}><Settings /></Box>
        </TabPanel>
      </Tabs>
    </main>
  );
}
