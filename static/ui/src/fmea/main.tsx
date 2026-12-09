import { createRoot } from 'react-dom/client';
import { view } from '@forge/bridge';
import '../shared/styles.css';
import { ErrorBoundary } from '../shared/ErrorBoundary';
import { App } from './App';

void view.theme.enable();
createRoot(document.getElementById('root')!).render(<ErrorBoundary><App /></ErrorBoundary>);
