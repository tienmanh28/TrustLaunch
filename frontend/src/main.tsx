import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {installChunkReloadRecovery} from './app/chunkReload';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import './index.css';
import './visual-fidelity.css';
import './guided-ux.css';
import './link-system.css';
import './action-system.css';
import './interactive-states.css';
import './footer-premium.css';
import './theme.css';

// Before rendering: a lazy chunk deleted by a newer deploy reloads once instead of leaving a blank page.
installChunkReloadRecovery();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
