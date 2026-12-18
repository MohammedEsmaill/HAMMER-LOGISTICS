import {
  BadgeCheck,
  ClipboardList,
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
} from 'lucide-react';
import type { Permission } from '@/auth/permissions';

export type NavGroup = 'operations' | 'finance' | 'admin';

/** The sidebar sections, in order. */
export const NAV_GROUPS: { key: NavGroup; label: string }[] = [
  { key: 'operations', label: 'التشغيل' },
  { key: 'finance', label: 'المالية' },
  { key: 'admin', label: 'الإدارة' },
];

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** The sidebar section; none = above the sections (home). */
  group?: NavGroup;
  /** Shown to users holding any of these; empty = every logged-in user. */
  any: Permission[];
}

/** One list drives the sidebar, the route guards and the home page shortcuts. */
export const NAV: NavItem[] = [
  { to: '/', label: 'الرئيسية', icon: LayoutDashboard, any: [] },
  {
    to: '/shipments',
    label: 'الشحنات',
    icon: Container,
    group: 'operations',
    any: ['shipments.view.all', 'shipments.view.own'],
  },
  {
    // the Nafeza team's follow-up of sea imports, in place of their sheet
    to: '/nafeza',
    label: 'متابعة النافذة',
    icon: ClipboardList,
    group: 'operations',
    any: ['shipments.nafeza'],
  },
  {
    // ACID numbers booked ahead of the shipment
    to: '/acids',
    label: 'أرقام ACID',
    icon: Hash,
    group: 'operations',
    any: ['shipments.nafeza'],
  },
  {
    // the SCAN desk's work list: the papers not complete
    to: '/missing-documents',
    label: 'مستندات غير مكتملة',
    icon: FileWarning,
    group: 'operations',
    any: ['shipments.documents.upload'],
  },
  {
    to: '/documents',
    label: 'مركز المستندات',
    icon: FolderOpen,
    group: 'operations',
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
