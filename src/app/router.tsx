import React from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { HomePage } from '../pages/HomePage/HomePage';
import { ExplorePage } from '../pages/ExplorePage/ExplorePage';
import { ProjectDetailPage } from '../pages/ProjectDetailPage/ProjectDetailPage';
import { CreateProjectPage } from '../pages/CreateProjectPage/CreateProjectPage';
import { DashboardPage } from '../pages/DashboardPage/DashboardPage';
import { FounderDashboardPage } from '../pages/FounderDashboardPage/FounderDashboardPage';
import { ActivityPage } from '../pages/ActivityPage/ActivityPage';
import { NotFoundPage } from '../pages/NotFoundPage/NotFoundPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'explore', element: <ExplorePage /> },
      { path: 'projects/:projectId', element: <ProjectDetailPage /> },
      { path: 'create', element: <CreateProjectPage /> },
      { path: 'dashboard', element: <DashboardPage /> },
      { path: 'founder/projects/:projectId', element: <FounderDashboardPage /> },
      { path: 'activity', element: <ActivityPage /> },
      { path: '404', element: <NotFoundPage /> },
      { path: '*', element: <Navigate to="/404" replace /> }
    ]
  }
]);
