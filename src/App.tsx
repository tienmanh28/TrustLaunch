import React from 'react';
import { RouterProvider } from 'react-router-dom';
import { router } from './app/router';
import { WalletProvider } from './features/wallet/WalletContext';
import { ProjectProvider } from './features/projects/ProjectContext';
import { ToastProvider } from './components/feedback/ToastContext';

export default function App() {
  return (
    <ToastProvider>
      <WalletProvider>
        <ProjectProvider>
          <RouterProvider router={router} />
        </ProjectProvider>
      </WalletProvider>
    </ToastProvider>
  );
}
