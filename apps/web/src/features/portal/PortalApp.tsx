import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router';
import { GuestOnly, RequireAuth } from '@/auth/guards';
import { LoginPage } from '@/features/auth/LoginPage';
import { PortalInvoicePrint, PortalStatementPrint } from './PortalPrint';
import { PortalShell } from './PortalShell';

const ShipmentsPage = lazy(() => import('./ShipmentsPage'));
const InvoicesPage = lazy(() => import('./InvoicesPage'));
const StatementPage = lazy(() => import('./StatementPage'));

/** The client portal's pages: what a client's account sees instead of the system. */
export const portalRouter = createBrowserRouter([
  {
    path: '/login',
    element: (
      <GuestOnly>
        <LoginPage />
      </GuestOnly>
    ),
  },
  { path: '/print/invoices/:id', element: <RequireAuth><PortalInvoicePrint /></RequireAuth> },
  { path: '/print/statement', element: <RequireAuth><PortalStatementPrint /></RequireAuth> },
  {
    path: '/',
    element: (
      <RequireAuth>
        <PortalShell />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <Suspense fallback={null}><ShipmentsPage /></Suspense> },
      { path: 'invoices', element: <Suspense fallback={null}><InvoicesPage /></Suspense> },
      { path: 'statement', element: <Suspense fallback={null}><StatementPage /></Suspense> },
    ],
  },
  // anything of the system's: the portal's home
  { path: '*', element: <Navigate to="/" replace /> },
]);
