import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {installChunkReloadRecovery} from './app/chunkReload';
import {startLocale} from './i18n';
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

const root = document.getElementById('root')!;
startLocale().then(() => createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
), () => {
  // The texts did not arrive, so this one notice carries both languages.
  root.setAttribute('role', 'alert');
  root.style.padding = '24px';
  root.textContent = 'This page could not load. Check your connection and reload. · Trang chưa tải được. Bạn kiểm tra kết nối rồi tải lại.';
});
