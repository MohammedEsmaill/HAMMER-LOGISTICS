import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import { createBrowserRouter } from 'react-router';
import { GuestOnly, RequireAuth, RequirePermission } from '@/auth/guards';
import { LoginPage } from '@/features/auth/LoginPage';
import { AppShell } from '@/layout/AppShell';
import { NAV } from '@/layout/nav';

// every page is its own chunk, loaded when first visited
const HomePage = lazy(() => import('@/pages/HomePage'));
const NotificationSettingsPage = lazy(() => import('@/features/push/NotificationSettingsPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));
const ComingSoonPage = lazy(() => import('@/pages/ComingSoonPage'));

/** Screens built so far; the rest show "coming next" until their step. */
const PAGES: Record<string, LazyExoticComponent<ComponentType>> = {
  '/users': lazy(() => import('@/features/users/UsersPage')),
  '/roles': lazy(() => import('@/features/roles/RolesPage')),
  '/employees': lazy(() => import('@/features/employees/EmployeesPage')),
  '/clearers': lazy(() => import('@/features/clearers/ClearersPage')),
  '/shipments': lazy(() => import('@/features/shipments/ShipmentsPage')),
  '/missing-documents': lazy(() => import('@/features/shipments/MissingDocumentsPage')),
  '/custody-requests': lazy(() => import('@/features/finance/MyCustodyRequestsPage')),
  '/nafeza': lazy(() => import('@/features/nafeza/NafezaBoardPage')),
  '/under-work': lazy(() => import('@/features/shipments/UnderWorkPage')),
  '/acids': lazy(() => import('@/features/nafeza/AcidsPage')),
  '/clients': lazy(() => import('@/features/clients/ClientsPage')),
  '/lookups': lazy(() => import('@/features/lookups/LookupsPage')),
  '/treasury': lazy(() => import('@/features/finance/TreasuryPage')),
  '/internal-accounts': lazy(() => import('@/features/finance/InternalAccountsPage')),
  '/transport-suppliers': lazy(() => import('@/features/transport/SuppliersPage')),
  '/journal': lazy(() => import('@/features/finance/JournalPage')),
  '/pending': lazy(() => import('@/features/finance/PendingPage')),
  '/fixed-assets': lazy(() => import('@/features/finance/FixedAssetsPage')),
  '/general-ledger': lazy(() => import('@/features/finance/GeneralLedgerPage')),
  '/reports': lazy(() => import('@/features/finance/ReportsPage')),
  '/approvals': lazy(() => import('@/features/finance/ApprovalsPage')),
  '/payroll': lazy(() => import('@/features/finance/PayrollPage')),
  '/expenses': lazy(() => import('@/features/finance/ExpensesPage')),
  '/agency-commissions': lazy(() => import('@/features/finance/AgencyCommissionsPage')),
  '/extra-invoices': lazy(() => import('@/features/finance/ExtraInvoicesPage')),
  '/custodies': lazy(() => import('@/features/finance/CustodiesPage')),
  '/ledgers': lazy(() => import('@/features/finance/LedgersPage')),
  '/shipment-accounts': lazy(() => import('@/features/finance/ShipmentAccountsPage')),
  '/client-ledgers': lazy(() => import('@/features/finance/ClientLedgersPage')),
  '/einvoice': lazy(() => import('@/features/finance/EinvoicePage')),
  '/settings': lazy(() => import('@/features/settings/SettingsPage')),
  '/notifications': lazy(() => import('@/features/notifications/NotificationsPage')),
  '/backups': lazy(() => import('@/features/backups/BackupsPage')),
  '/audit': lazy(() => import('@/features/audit/AuditLogPage')),
  '/documents': lazy(() => import('@/features/documents/DocumentsCenterPage')),
  '/guide': lazy(() => import('@/features/guide/GuidePage')),
};

const NewShipmentPage = lazy(() => import('@/features/shipments/NewShipmentPage'));
const ShipmentDetailPage = lazy(() => import('@/features/shipments/ShipmentDetailPage'));
const SHIPMENT_VIEW = ['shipments.view.all', 'shipments.view.own'] as const;
const ShipmentAccountPage = lazy(() => import('@/features/finance/ShipmentAccountPage'));
const ReportPrintPage = lazy(() => import('@/features/finance/ReportPrintPage'));
const TableReportPage = lazy(() => import('@/components/report/TableReportPage'));
const AccountPage = lazy(() => import('@/features/finance/AccountPage'));
const PartyPage = lazy(() => import('@/features/finance/PartyPage'));
const TransportSupplierPage = lazy(() => import('@/features/transport/SuppliersPage').then((m) => ({ default: m.TransportSupplierPage })));
const InvoicePrintPage = lazy(() => import('@/features/finance/InvoicePrintPage'));
const ShipmentPrintPage = lazy(() => import('@/features/shipments/ShipmentPrintPage'));
const ReconciliationPrintPage = lazy(() => import('@/features/finance/ReconciliationPrintPage'));
const StatementsPrintPage = lazy(() => import('@/features/finance/StatementsPrintPage'));
const ShipmentInvoicesPrintPage = lazy(() => import('@/features/finance/ShipmentInvoicesPrintPage'));
const ShipmentsReportPage = lazy(() => import('@/features/shipments/ShipmentsReportPage'));
const GuidePrintPage = lazy(() => import('@/features/guide/GuidePrintPage'));
const ClientLedgerPage = lazy(() => import('@/features/finance/ClientLedgerPage'));
const ClearerStatementPage = lazy(() => import('@/features/finance/ClearerStatementPage'));
const ClientStatementPrintPage = lazy(() => import('@/features/finance/ClientStatementPrintPage'));
const TRANSPORT_VIEW = [
  'finance.custody.manage',
  'finance.bank.record',
  'finance.journal.view',
  'finance.shipment-account.view',
  'finance.statement.manage',
  'finance.review',
  'finance.approve',
] as const;
const ACCOUNT_VIEW = [
  'finance.shipment-account.view',
  'finance.statement.manage',
  'finance.collections.manage',
  'finance.review',
  'finance.manager_approve',
  'finance.approve',
  'finance.client-ledger.view',
] as const;

/** Every section is guarded by the same permissions that show it in the sidebar. */
const sections = NAV.filter((n) => n.to !== '/').map((item) => {
  const Page = PAGES[item.to];
  return {
    path: item.to.slice(1),
    element: (
      item.any.length === 0 ? (
        Page ? <Page /> : <ComingSoonPage title={item.label} />
      ) : (
        <RequirePermission any={item.any}>{Page ? <Page /> : <ComingSoonPage title={item.label} />}</RequirePermission>
      )
    ),
  };
});

export const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <GuestOnly>
        <LoginPage />
      </GuestOnly>
    ),
  },
  {
    // the printable invoice, without the app around it
    path: '/print/invoices/:id',
    element: (
      <RequireAuth>
        <RequirePermission any={[...ACCOUNT_VIEW, 'shipments.invoices.view']}>
          <Suspense fallback={null}>
            <InvoicePrintPage />
          </Suspense>
        </RequirePermission>
      </RequireAuth>
    ),
  },
  {
    // a shipment's approved invoices together, one per page
    path: '/print/shipment-invoices/:shipmentId',
    element: (
      <RequireAuth>
        <RequirePermission any={['shipments.invoices.view']}>
          <Suspense fallback={null}>
            <ShipmentInvoicesPrintPage />
          </Suspense>
        </RequirePermission>
      </RequireAuth>
    ),
  },
  {
    // a saved bank reconciliation on paper or in Excel
    path: '/print/reconciliations/:id',
    element: (
      <RequireAuth>
        <RequirePermission any={['finance.bank.reconcile', 'finance.gl.view']}>
          <Suspense fallback={null}>
            <ReconciliationPrintPage />
          </Suspense>
        </RequirePermission>
      </RequireAuth>
    ),
  },
  {
    // a financial statement on paper or in Excel, for whoever sees the general accounts
    path: '/print/statements',
    element: (
      <RequireAuth>
        <RequirePermission any={['finance.gl.view']}>
          <Suspense fallback={null}>
            <StatementsPrintPage />
          </Suspense>
        </RequirePermission>
      </RequireAuth>
    ),
  },
  {
    // a report pulled from a page («تقرير»): the page built it with what its user may see
    path: '/print/table/:id',
    element: (
      <RequireAuth>
        <Suspense fallback={null}>
          <TableReportPage />
        </Suspense>
      </RequireAuth>
    ),
  },
  {
    // a role's guide on paper, for whoever may read it
    path: '/print/guide/:role',
    element: (
      <RequireAuth>
        <Suspense fallback={null}>
          <GuidePrintPage />
        </Suspense>
      </RequireAuth>
    ),
  },
  {
    // every shipment the list's filters match, on paper or in Excel, for whoever sees the list
    path: '/print/shipments-report',
    element: (
      <RequireAuth>
        <RequirePermission any={[...SHIPMENT_VIEW]}>
          <Suspense fallback={null}>
            <ShipmentsReportPage />
          </Suspense>
        </RequirePermission>
      </RequireAuth>
    ),
  },
  {
    // a shipment's data on paper, for whoever can see the shipment
    path: '/print/shipments/:id',
    element: (
      <RequireAuth>
        <RequirePermission any={[...SHIPMENT_VIEW]}>
          <Suspense fallback={null}>
            <ShipmentPrintPage />
          </Suspense>
        </RequirePermission>
      </RequireAuth>
    ),
  },
  {
    // a client statement on paper
    path: '/print/client-ledgers/:id',
    element: (
      <RequireAuth>
        <RequirePermission any={['finance.client-ledger.view']}>
          <Suspense fallback={null}>
            <ClientStatementPrintPage />
          </Suspense>
        </RequirePermission>
      </RequireAuth>
    ),
  },
  {
    // a printable report, without the app around it
    path: '/print/reports/:kind',
    element: (
      <RequireAuth>
        <RequirePermission any={['finance.journal.view', 'finance.profit.view']}>
          <Suspense fallback={null}>
            <ReportPrintPage />
          </Suspense>
        </RequirePermission>
      </RequireAuth>
    ),
  },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <HomePage /> },
      ...sections,
      { path: 'me', element: <NotificationSettingsPage /> },
      { path: 'me/notifications', element: <NotificationSettingsPage /> },
      {
        path: 'shipments/new',
        element: (
          <RequirePermission any={['shipments.create']}>
            <NewShipmentPage />
          </RequirePermission>
        ),
      },
      {
        path: 'shipment-accounts/:id',
        element: (
          <RequirePermission any={[...ACCOUNT_VIEW, 'finance.custody.manage']}>
            <ShipmentAccountPage />
          </RequirePermission>
        ),
      },
      {
        path: 'ledgers/clearers/:id',
        element: (
          <RequirePermission any={['finance.ledgers.view']}>
            <ClearerStatementPage />
          </RequirePermission>
        ),
      },
      {
        path: 'client-ledgers/:id',
        element: (
          <RequirePermission any={['finance.client-ledger.view']}>
            <ClientLedgerPage />
          </RequirePermission>
        ),
      },
      {
        path: 'transport-suppliers/:id',
        element: (
          <RequirePermission any={[...TRANSPORT_VIEW]}>
            <TransportSupplierPage />
          </RequirePermission>
        ),
      },
      {
        path: 'internal-accounts/:id',
        element: (
          <RequirePermission any={['finance.parties.view', 'finance.parties.record', 'finance.parties.manage']}>
            <PartyPage />
          </RequirePermission>
        ),
      },
      {
        path: 'treasury/:id',
        element: (
          <RequirePermission any={['finance.balances.view', 'finance.accounts.manage']}>
            <AccountPage />
          </RequirePermission>
        ),
      },
      {
        path: 'shipments/:id',
        element: (
          <RequirePermission any={[...SHIPMENT_VIEW]}>
            <ShipmentDetailPage />
          </RequirePermission>
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
