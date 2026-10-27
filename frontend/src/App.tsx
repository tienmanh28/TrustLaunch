import React from 'react';
import { RouterProvider } from 'react-router-dom';
import { router } from './app/router';
import { WalletProvider } from './features/wallet/WalletContext';
import { ProjectProvider } from './features/projects/ProjectContext';
import { ToastProvider } from './components/feedback/ToastContext';
import {AppErrorBoundary} from './components/feedback/Recovery';

export default function App() {
  return (
    <AppErrorBoundary><ToastProvider>
      <WalletProvider>
        <ProjectProvider>
          {/* Keep route context synchronous with lazy pages and header interactions. */}
          <RouterProvider router={router} useTransitions={false} />
        </ProjectProvider>
      </WalletProvider>
    </ToastProvider></AppErrorBoundary>
  );
}
