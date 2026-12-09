import { createRoot } from 'react-dom/client';
import { view } from '@forge/bridge';
import '../shared/styles.css';
import { Panel } from './Panel';

void view.theme.enable();
view.getContext().then((ctx) => {
  const issueKey = (ctx.extension as { issue?: { key: string } }).issue?.key ?? '';
  createRoot(document.getElementById('root')!).render(<Panel issueKey={issueKey} />);
});
