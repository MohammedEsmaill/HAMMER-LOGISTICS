import {
  BadgeCheck,
  ClipboardList,
  FilePlus2,
  ListChecks,
  Hash,
  Hourglass,
  Calculator,
  Scale,
  Monitor,
  Contact,
  Settings,
  BookOpenText,
  Briefcase,
  HandCoins,
  Landmark,
  Building2,
  BookOpen,
  Truck,
  Container,
  DatabaseBackup,
  FolderOpen,
  HardHat,
  LayoutDashboard,
  ListTree,
  ScrollText,
  MessageCircle,
  NotebookPen,
  FileBarChart,
  FileWarning,
  ReceiptText,
  ShieldCheck,
  UserCog,
  Users,
  type LucideIcon,
  ClipboardCheck,
  Percent,
} from 'lucide-react';
import type { Permission } from '@/auth/permissions';

export type NavGroup = 'operation' | 'nafeza' | 'scan' | 'finance' | 'admin';

/** The sidebar sections, in order: one for each operating department, then finance and admin. */
export const NAV_GROUPS: { key: NavGroup; label: string }[] = [
  { key: 'operation', label: 'الأوبريشن' },
  { key: 'nafeza', label: 'النافذة' },
  { key: 'scan', label: 'SCAN' },
  { key: 'finance', label: 'المالية' },
  { key: 'admin', label: 'الإدارة' },
];

/** A number beside a link: what waits there for this user (from /dashboard/nav-counts). */
export type NavBadge = 'myShipments' | 'missingDocs' | 'custodyRequests' | 'nafezaLate' | 'acidsDue';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** The sidebar section; none = above the sections (home). */
  group?: NavGroup;
  /** Shown to users holding any of these; empty = every logged-in user. */
  any: Permission[];
  badge?: NavBadge;
}

/** One list drives the sidebar, the route guards and the home page shortcuts. */
export const NAV: NavItem[] = [
  { to: '/', label: 'الرئيسية', icon: LayoutDashboard, any: [] },
  {
    to: '/shipments',
    label: 'الشحنات',
    icon: Container,
    group: 'operation',
    any: ['shipments.view.all', 'shipments.view.own'],
    badge: 'myShipments',
  },
  {
    // the operations' CERT STATUS sheet: certificate in, not released yet
    to: '/under-work',
    label: 'شحنات تحت التشغيل',
    icon: ClipboardCheck,
    // the accounts see it in their own section; operation and Nafeza in theirs (ROLE_SECTIONS)
    group: 'finance',
    any: ['custody.request', 'shipments.nafeza', 'finance.journal.view'],
  },
  {
    // the operation employee's own custody requests, every status
    to: '/custody-requests',
    label: 'طلبات العهد',
    icon: HandCoins,
    group: 'operation',
    any: ['custody.request'],
    badge: 'custodyRequests',
  },
  {
    // the Nafeza team's follow-up of sea imports, in place of their sheet
    to: '/nafeza',
    label: 'متابعة النافذة',
    icon: ClipboardList,
    group: 'nafeza',
    any: ['shipments.nafeza'],
    badge: 'nafezaLate',
  },
  {
    // ACID numbers booked ahead of the shipment
    to: '/acids',
    label: 'أرقام ACID',
    icon: Hash,
    group: 'nafeza',
    any: ['shipments.nafeza'],
    badge: 'acidsDue',
  },
  {
    // the SCAN desk's work list: the papers not complete
    to: '/missing-documents',
    label: 'مستندات غير مكتملة',
    icon: FileWarning,
    group: 'scan',
    any: ['shipments.documents.upload'],
    badge: 'missingDocs',
  },
  {
    to: '/documents',
    label: 'مركز المستندات',
    icon: FolderOpen,
    group: 'scan',
    any: ['documents.view.all', 'documents.view.own'],
  },
  {
    to: '/journal',
    label: 'اليوميات',
    icon: NotebookPen,
    group: 'finance',
    any: ['finance.journal.view'],
  },
  {
    to: '/pending',
    label: 'الحركات المعلقة',
    icon: Hourglass,
    group: 'finance',
    any: [
      'finance.collections.deposit',
      'finance.collections.manage',
      'finance.review',
      'finance.manager_approve',
      'finance.approve',
      'finance.approved.edit', 'finance.edit.approved',
      'finance.movements.create',
      'finance.bank.record',
      'finance.custody.manage',
      'finance.custody.settle',
      'finance.expenses.manage',
      'custody.request',
    ],
  },
  {
    to: '/treasury',
    label: 'الخزن والحسابات البنكية',
    icon: Landmark,
    group: 'finance',
    any: ['finance.balances.view', 'finance.accounts.manage'],
  },
  {
    // an invoice beside a shipment's own, typed by hand, any issuing company
    to: '/extra-invoices',
    label: 'الفواتير الإضافية',
    icon: FilePlus2,
    group: 'finance',
    any: ['finance.statement.manage', 'finance.collections.manage', 'finance.shipment-account.view', 'finance.review', 'finance.manager_approve', 'finance.approve'],
  },
  {
    // the agencies' delegates' commission on each permit collected, paid by group
    to: '/agency-commissions',
    label: 'عمولات التوكيلات',
    icon: Percent,
    group: 'finance',
    any: ['finance.expenses.manage', 'finance.bank.record', 'finance.review', 'finance.manager_approve', 'finance.approve', 'finance.journal.view'],
  },
  {
    to: '/internal-accounts',
    label: 'الحسابات الداخلية',
    icon: Building2,
    group: 'finance',
    any: ['finance.parties.view', 'finance.parties.record', 'finance.parties.manage'],
  },
  {
    to: '/transport-suppliers',
    label: 'موردو النقل',
    icon: Truck,
    group: 'finance',
    any: ['finance.custody.manage', 'finance.bank.record', 'finance.journal.view', 'finance.review', 'finance.approve'],
  },
  {
    to: '/approvals',
    label: 'اعتماد المعاملات المالية',
    icon: BadgeCheck,
    group: 'finance',
    any: [
      'finance.review',
      'finance.manager_approve',
      'finance.approve',
      'finance.approved.edit', 'finance.edit.approved',
      'finance.movements.create',
      // the cancellation requests are decided there
      'finance.cancel',
      'finance.cancel.request',
    ],
  },
  {
    to: '/payroll',
    label: 'الرواتب والسُّلف',
    icon: HandCoins,
    group: 'finance',
    any: ['finance.payroll.manage', 'finance.approve'],
  },
  {
    to: '/custodies',
    label: 'العهد',
    icon: Briefcase,
    group: 'finance',
    any: ['finance.custody.manage', 'finance.custody.settle', 'finance.bank.record', 'finance.fees.pay', 'finance.ledgers.view', 'finance.review', 'finance.manager_approve', 'finance.approve'],
  },
  {
    to: '/ledgers',
    label: 'كشوف الحساب',
    icon: BookOpenText,
    group: 'finance',
    any: ['finance.ledgers.view', 'finance.ledger.own'],
  },
  {
    to: '/shipment-accounts',
    label: 'حسابات الشحنات',
    icon: Calculator,
    group: 'finance',
    // the general auditor and the treasury manager: the data and the costs, without the client's side
    any: ['finance.shipment-account.view', 'finance.statement.manage', 'finance.collections.manage', 'finance.review', 'finance.custody.manage'],
  },
  {
    to: '/client-ledgers',
    label: 'حسابات العملاء',
    icon: Contact,
    group: 'finance',
    any: ['finance.client-ledger.view'],
  },
  {
    to: '/einvoice',
    label: 'الفاتورة الإلكترونية',
    icon: ReceiptText,
    group: 'finance',
    any: ['finance.einvoice.submit'],
  },
  {
    to: '/general-ledger',
    label: 'الحسابات العامة',
    icon: Scale,
    group: 'finance',
    any: ['finance.gl.view', 'finance.bank.reconcile', 'finance.months.close'],
  },
  {
    to: '/fixed-assets',
    label: 'الأصول الثابتة',
    icon: Monitor,
    group: 'finance',
    any: ['assets.manage', 'assets.transact', 'finance.gl.view'],
  },
  {
    to: '/reports',
    label: 'التقارير',
    icon: FileBarChart,
    group: 'finance',
    any: ['finance.journal.view', 'finance.profit.view'],
  },
  { to: '/clients', label: 'العملاء والمصانع', icon: Building2, group: 'admin', any: ['clients.view'] },
  { to: '/employees', label: 'الموظفون', icon: Users, group: 'admin', any: ['employees.manage'] },
  { to: '/clearers', label: 'المستخلصون', icon: HardHat, group: 'admin', any: ['clearers.manage'] },
  { to: '/users', label: 'المستخدمون', icon: UserCog, group: 'admin', any: ['users.manage', 'users.attendance'] },
  { to: '/roles', label: 'الأدوار والصلاحيات', icon: ShieldCheck, group: 'admin', any: ['roles.manage'] },
  {
    to: '/lookups',
    label: 'القوائم الثابتة',
    icon: ListTree,
    group: 'admin',
    any: ['lookups.add', 'lookups.manage'],
  },
  { to: '/settings', label: 'إعدادات الشركة', icon: Settings, group: 'admin', any: ['settings.manage', 'settings.issuers'] },
  {
    to: '/notifications',
    label: 'إشعارات واتساب',
    icon: MessageCircle,
    group: 'admin',
    any: ['notifications.manage'],
  },
  { to: '/audit', label: 'سجل العمليات', icon: ScrollText, group: 'admin', any: ['audit.view'] },
  { to: '/backups', label: 'النسخ الاحتياطي والفحص', icon: DatabaseBackup, group: 'admin', any: ['backups.manage'] },
  { to: '/guide', label: 'دليل الاستخدام', icon: BookOpen, any: [] },
];

/** The operating roles: each sees its own department's section, laid out for its work. */
export const OPERATING_ROLES = ['OPERATION', 'NAFEZA', 'SCAN'] as const;
export type OperatingRole = (typeof OPERATING_ROLES)[number];

/** A link in a department's section: a page of NAV (or a form), named for that department. */
export interface SidebarEntry extends NavItem {
  group: NavGroup;
}

const page = (to: string) => NAV.find((n) => n.to === to)!;
const NEW_SHIPMENT: Omit<SidebarEntry, 'group'> = { to: '/shipments/new', label: 'تسجيل شحنة', icon: FilePlus2, any: ['shipments.create'] };

/** What each operating role sees in its section, in order (still only what its permissions open). */
export const ROLE_SECTIONS: Record<OperatingRole, SidebarEntry[]> = {
  OPERATION: [
    { ...page('/shipments'), label: 'شحناتي', group: 'operation' },
    { ...page('/under-work'), group: 'operation' },
    { ...NEW_SHIPMENT, group: 'operation' },
    { ...page('/custody-requests'), group: 'operation' },
    { ...page('/missing-documents'), label: 'مستنداتي الناقصة', group: 'operation' },
    { ...page('/documents'), group: 'operation' },
  ],
  NAFEZA: [
    { ...page('/nafeza'), group: 'nafeza' },
    { ...page('/under-work'), group: 'nafeza' },
    { ...page('/acids'), group: 'nafeza' },
    { ...page('/shipments'), group: 'nafeza' },
    { ...page('/documents'), group: 'nafeza' },
    { to: '/lookups?tab=nafeza-terms', label: 'قوائم النافذة', icon: ListChecks, group: 'nafeza', any: ['lookups.add', 'lookups.manage'] },
  ],
  SCAN: [
    { ...NEW_SHIPMENT, group: 'scan' },
    { ...page('/shipments'), group: 'scan' },
    { ...page('/missing-documents'), group: 'scan' },
  ],
};

/**
 * The sidebar's links for this user. An operating role sees its own department's section
 * (several roles: several sections), and the finance and admin pages its permissions open,
 * less those its section holds already. Everyone else (the CEO, the managers, finance) sees
 * each page once, under the department it belongs to.
 */
export function sidebarEntries(roles: string[], canAny: (...p: Permission[]) => boolean): SidebarEntry[] {
  const allowed = <T extends NavItem>(i: T) => i.any.length === 0 || canAny(...i.any);
  const mine = OPERATING_ROLES.filter((r) => roles.includes(r));
  const placed = mine.flatMap((r) => ROLE_SECTIONS[r]).filter(allowed);
  const taken = new Set(placed.map((e) => e.to.split('?')[0]));
  const departments: NavGroup[] = ['operation', 'nafeza', 'scan'];
  const rest = NAV.filter((n): n is SidebarEntry => !!n.group)
    .filter(allowed)
    .filter((n) => (mine.length ? !departments.includes(n.group) : true))
    .filter((n) => !taken.has(n.to));
  return [...placed, ...rest];
}
