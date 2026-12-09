import { createRoot } from 'react-dom/client';
import { view } from '@forge/bridge';
import '../shared/styles.css';
import { App } from './App';

void view.theme.enable();
createRoot(document.getElementById('root')!).render(<App />);
