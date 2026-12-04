// The routes, with the code split by page (3.9), so the chart library loads only with the dashboard.
import { createBrowserRouter, type RouteObject } from 'react-router';
import { AppShell } from './AppShell';

const page = (load: () => Promise<{ default: React.ComponentType }>) => async () => ({ Component: (await load()).default });

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    hydrateFallbackElement: <div aria-busy="true" />,
    children: [
      { index: true, lazy: page(() => import('../sales/dashboard/DashboardPage')) },
      { path: 'pipeline', lazy: page(() => import('../sales/pipeline/PipelinePage')) },
      { path: 'deals', lazy: page(() => import('../sales/deals/DealsPage')) },
      { path: 'deals/:id', lazy: page(() => import('../sales/deals/DealPage')) },
      { path: 'contacts', lazy: page(() => import('../sales/contacts/ContactsPage')) },
      { path: 'contacts/:id', lazy: page(() => import('../sales/contacts/ContactPage')) },
      { path: 'organizations', lazy: page(() => import('../sales/organizations/OrganizationsPage')) },
      { path: 'organizations/:id', lazy: page(() => import('../sales/organizations/OrganizationPage')) },
      { path: '*', lazy: page(() => import('./NotFound')) },
    ],
  },
];

export function makeRouter() {
  return createBrowserRouter(routes);
}
