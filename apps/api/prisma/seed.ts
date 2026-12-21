/**
 * Idempotent seed: default roles, fixed lists and the first CEO account.
 * The CEO's credentials come from the environment, never from the code:
 *   SEED_CEO_EMAIL, SEED_CEO_PASSWORD, SEED_CEO_NAME, SEED_CEO_NATIONAL_ID
 */
import { NafezaList, PrismaClient } from '@prisma/client';
import { hash } from '@node-rs/argon2';
import { ARGON2_OPTIONS } from '../src/auth/password.service';
import countries from 'i18n-iso-countries';
import arabic from 'i18n-iso-countries/langs/ar.json';
import english from 'i18n-iso-countries/langs/en.json';
import {
  ALL_PERMISSIONS,
  HEAD_MANAGER_ROLE,
  mayHold,
  isPermission,
  NOT_TESTER,
  Permission,
  TESTER_ROLE,
} from '../src/auth/permissions';
import {
  AIRLINES,
  EGYPT_AIRPORTS,
  EGYPT_SEA_PORTS,
  SHIPPING_LINES,
  STORAGE_YARDS,
  WORLD_AIRPORTS,
  WORLD_SEA_PORTS,
  PORT_TRANSPORT_GROUPS,
  TRANSPORT_RULES,
  TRANSPORT_SUPPLIERS,
  ZONES,
} from './seed-data/lookups';
import {
  MORE_AIRLINES,
  MORE_AIRPORTS,
  MORE_SEA_PORTS,
  MORE_SHIPPING_LINES,
} from './seed-data/world-ports';
import {
  IATA_AIRPORTS,
  LOCODE_SEA_PORTS,
  portLines,
} from './seed-data/world-locode';

const prisma = new PrismaClient();

const SHIPMENT_STAGE_OPS: Permission[] = [
  'shipments.stage.operation',
  'shipments.stage.customs',
];

const ROLES: {
  name: string;
  description: string;
  permissions: Permission[];
}[] = [
  {
    name: 'HR',
    description: 'إدارة الموظفين والمستخدمين والمستخلصين',
    permissions: [
      'users.manage',
      'employees.manage',
      'employees.salary.view',
      'settings.manage',
      'clients.view',
      'clients.manage',
    ],
  },
  {
    name: 'SCAN',
    description: 'تسجيل الشحنات وتحديثها طوال التشغيل',
    permissions: [
      'shipments.view.all',
      'shipments.create',
      'shipments.basic.update',
      'shipments.operation.update',
      'shipments.customs.update',
      ...SHIPMENT_STAGE_OPS,
      'shipments.documents.upload',
      'shipments.documents.delete',
    ],
  },
  {
    name: 'OPERATION',
    description: 'متابعة شحنات عملائه من التبليغ حتى الصرف',
    permissions: [
      'shipments.view.own',
      'shipments.create',
      'documents.view.own',
      'documents.manage',
      'shipments.operation.update',
      'shipments.customs.update',
      ...SHIPMENT_STAGE_OPS,
      'shipments.documents.upload',
      'custody.request',
    ],
  },
  {
    name: 'NAFEZA',
    description: 'الإجراءات على النافذة الموحدة',
    permissions: [
      'lookups.add',
      'shipments.view.all',
      'shipments.customs.update',
      'shipments.stage.customs',
      'shipments.documents.upload',
      'documents.view.all',
      'documents.manage',
    ],
  },
  {
    name: 'AGENT',
    description: 'مندوب توكيلات',
    // the shipments he holds a custody on
    permissions: ['shipments.view.own'],
  },
  {
    name: 'CLEARER',
    description: 'مستخلص',
    permissions: ['shipments.view.own', 'finance.ledger.own'],
  },
  {
    name: 'TREASURY_MANAGER',
    description: 'مدير الخزنة',
    permissions: [
      'employees.salary.view',
      'shipments.view.all',
      'finance.balances.view',
      'finance.movements.create',
      'finance.payroll.manage',
      'finance.expenses.manage',
      'finance.expenses.report',
      'finance.custody.manage',
      'finance.fees.pay',
      'finance.ledgers.view',
      'finance.client-ledger.view',
      'finance.journal.view',
      'finance.parties.view',
      'finance.parties.record',
    ],
  },
  {
    name: 'ACCOUNTANT',
    description: 'المحاسب: التحويلات البنكية وتصفية العهد',
    permissions: [
      'shipments.view.all',
      'finance.custody.settle',
      'finance.shipment-account.view',
      'finance.parties.view',
      'finance.parties.record',
      'finance.bank.record',
      'finance.journal.view',
    ],
  },
  {
    name: 'ACCOUNTS_MANAGER',
    description: 'مدير الحسابات: الاعتماد النهائي لكل الحركات',
    permissions: [
      'shipments.view.all',
      'finance.approve',
      'finance.payroll.manage',
      'finance.fees.pay',
      'employees.salary.view',
      'finance.ledgers.view',
      'finance.shipment-account.view',
      'finance.client-ledger.view',
      'finance.journal.view',
      'finance.parties.view',
      'finance.profit.view',
    ],
  },
  {
    name: 'FINANCIAL_RELATIONS',
    description: 'مدير العلاقات المالية',
    permissions: [
      'clients.view',
      'clients.manage',
      'shipments.view.all',
      'finance.balances.view',
      'finance.ledgers.view',
      'finance.shipment-account.view',
      'finance.collections.manage',
      'finance.client-ledger.view',
      'finance.journal.view',
      'finance.profit.view',
    ],
  },
  {
    name: 'CLIENT_ACCOUNTANT',
    description: 'محاسب العملاء: إنهاء حساب الشحنة وإصدار فواتير العملاء',
    permissions: [
      'shipments.view.all',
      'finance.shipment-account.view',
      'finance.statement.manage',
      'finance.client-ledger.view',
    ],
  },
  {
    // edits all the data and the lists that may change; no money at all
    name: 'MODERATOR',
    description:
      'الموديريتور: تعديل كل البيانات والثوابت، باستثناء اليوميات والمعاملات وحسابات الشحنات',
    permissions: [
      'users.signatures',
      'users.manage',
      'employees.manage',
      'employees.salary.view',
      'clearers.manage',
      'clients.view',
      'clients.manage',
      'lookups.add',
      'lookups.manage',
      'shipments.view.all',
      'shipments.create',
      'shipments.basic.update',
      'shipments.operation.update',
      'shipments.customs.update',
      'shipments.stage.operation',
      'shipments.stage.customs',
      'shipments.reassign',
      'shipments.documents.upload',
      'shipments.documents.delete',
      'audit.view',
      'documents.view.all',
      'documents.manage',
      'finance.accounts.manage',
      'finance.prices.manage',
      'finance.parties.manage',
      'settings.manage',
    ],
  },
  {
    // second after the CEO: everything but managing roles and approving
    name: HEAD_MANAGER_ROLE,
    description:
      'المدير العام: كل الصلاحيات ما عدا إدارة الأدوار والاعتماد المالي',
    permissions: ALL_PERMISSIONS.filter(
      (p) =>
        mayHold(HEAD_MANAGER_ROLE, p) &&
        // the "own" views are for who sees part only
        ![
          'shipments.view.own',
          'documents.view.own',
          'finance.ledger.own',
        ].includes(p),
    ),
  },
  {
    name: TESTER_ROLE,
    description:
      'تجربة النظام: كل الصلاحيات ما عدا البيانات الأساسية والإعدادات، ويعدّل ما سجّله فقط',
    permissions: ALL_PERMISSIONS.filter((p) => !NOT_TESTER.has(p)),
  },
  {
    name: 'GENERAL_AUDITOR',
    description: 'المراجع العام: مراجعة كل الحركات',
    permissions: [
      'shipments.view.all',
      'audit.view',
      'finance.review',
      'finance.journal.view',
      'finance.parties.view',
      'finance.client-ledger.view',
    ],
  },
];

/**
 * Permissions added to existing roles by a release. Each grant runs once per database
 * (recorded in settings), so a permission the CEO later removes is not given back.
 */
const GRANTS: {
  id: string;
  roles: Record<string, Permission[]>;
  /** Permissions the release takes away, once, from roles that still have them. */
  revoke?: Record<string, Permission[]>;
}[] = [
  {
    // after the full test (Nov 2026): the agent sees the shipments he holds a custody on;
    // the general auditor reads the clients' statements
    id: 'qa-2026-11-30',
    roles: {
      AGENT: ['shipments.view.own'],
      GENERAL_AUDITOR: ['finance.client-ledger.view'],
    },
    revoke: { AGENT: ['shipments.view.all'] },
  },
  {
    id: 'finance-phase-1',
    roles: {
      TREASURY_MANAGER: ['finance.balances.view', 'finance.movements.create'],
      ACCOUNTANT: ['finance.review'],
      ACCOUNTS_MANAGER: ['finance.manager_approve'],
      FINANCIAL_RELATIONS: ['finance.balances.view'],
      GENERAL_AUDITOR: ['finance.approve'],
    },
  },
  {
    id: 'finance-phase-2',
    roles: {
      TREASURY_MANAGER: [
        'finance.payroll.manage',
        'finance.expenses.manage',
        'finance.expenses.report',
      ],
    },
  },
  {
    id: 'finance-phase-3',
    roles: {
      TREASURY_MANAGER: ['finance.custody.manage', 'finance.ledgers.view'],
      ACCOUNTS_MANAGER: ['finance.ledgers.view'],
      FINANCIAL_RELATIONS: ['finance.ledgers.view'],
      CLEARER: ['finance.ledger.own'],
    },
  },
  {
    id: 'finance-phase-4',
    roles: {
      ACCOUNTANT: ['finance.shipment-account.view', 'finance.statement.manage'],
      ACCOUNTS_MANAGER: [
        'finance.shipment-account.view',
        'finance.client-ledger.view',
      ],
      FINANCIAL_RELATIONS: [
        'finance.shipment-account.view',
        'finance.collections.manage',
        'finance.client-ledger.view',
      ],
      TREASURY_MANAGER: ['finance.client-ledger.view'],
    },
  },
  {
    // HR adds the company emails with the users and accounts
    id: 'hr-company-settings',
    roles: { HR: ['settings.manage'] },
  },
  {
    // the clients screen is for the CEO, HR and the financial relations manager;
    // the others pick clients from the short lists of the shipment screens
    id: 'clients-screen-and-journal',
    roles: {
      HR: ['clients.view', 'clients.manage'],
      TREASURY_MANAGER: ['finance.journal.view'],
      ACCOUNTS_MANAGER: ['finance.journal.view'],
      FINANCIAL_RELATIONS: ['finance.journal.view'],
      GENERAL_AUDITOR: ['finance.journal.view'],
    },
    revoke: Object.fromEntries(
      [
        'SCAN',
        'OPERATION',
        'NAFEZA',
        'TREASURY_MANAGER',
        'ACCOUNTANT',
        'ACCOUNTS_MANAGER',
        'GENERAL_AUDITOR',
      ].map((role) => [role, ['clients.view']]),
    ),
  },
  {
    // operation registers shipments too, for its own clients only
    id: 'operation-registers-shipments',
    roles: { OPERATION: ['shipments.create'] },
  },
  {
    // the accounting roles of Nov 2026: the accounts manager reviews, the general
    // auditor approves; the accountant settles custodies; the client accountant
    // finishes shipment accounts and issues the client invoices
    id: 'accounting-roles-2026-11',
    roles: {
      TREASURY_MANAGER: ['finance.fees.pay'],
      ACCOUNTANT: ['finance.custody.settle'],
      ACCOUNTS_MANAGER: [
        'finance.review',
        'finance.payroll.manage',
        'finance.fees.pay',
        'employees.salary.view',
      ],
    },
    revoke: {
      ACCOUNTANT: ['finance.review', 'finance.statement.manage'],
      ACCOUNTS_MANAGER: ['finance.manager_approve'],
    },
  },
  {
    // the general auditor reviews first, the accounts manager approves last
    id: 'approval-order-2026-11',
    roles: {
      GENERAL_AUDITOR: ['finance.review'],
      ACCOUNTS_MANAGER: ['finance.approve'],
    },
    revoke: {
      GENERAL_AUDITOR: ['finance.approve'],
      ACCOUNTS_MANAGER: ['finance.review'],
    },
  },
  {
    // the internal accounts: sister companies and owners
    id: 'internal-parties',
    roles: {
      TREASURY_MANAGER: ['finance.parties.view', 'finance.parties.record'],
      ACCOUNTANT: ['finance.parties.view', 'finance.parties.record'],
      GENERAL_AUDITOR: ['finance.parties.view'],
      ACCOUNTS_MANAGER: ['finance.parties.view'],
    },
  },
  {
    // cash is the treasury manager's; the bank the accountant's (and the treasury manager's)
    id: 'bank-payments',
    roles: { ACCOUNTANT: ['finance.bank.record', 'finance.journal.view'] },
  },
  {
    // the documents center: operation for its own clients, Nafeza for all
    id: 'documents-center',
    roles: {
      OPERATION: ['documents.view.own', 'documents.manage'],
      NAFEZA: ['documents.view.all', 'documents.manage'],
    },
  },
  {
    // each shipment's profit: the CEO, the accounts manager and the financial relations manager
    id: 'shipment-profit',
    roles: {
      ACCOUNTS_MANAGER: ['finance.profit.view'],
      FINANCIAL_RELATIONS: ['finance.profit.view'],
    },
  },
  {
    // the general ledger and trial balance: the accounts manager and the general auditor
    id: 'general-ledger',
    roles: {
      ACCOUNTS_MANAGER: ['finance.gl.view'],
      GENERAL_AUDITOR: ['finance.gl.view'],
    },
  },
  {
    // closing the months: the accounts manager; reconciling the banks: the accountant,
    // the treasury manager and the accounts manager (the CEO holds everything)
    id: 'months-and-bank-reconciliation',
    roles: {
      ACCOUNTS_MANAGER: ['finance.months.close', 'finance.bank.reconcile'],
      TREASURY_MANAGER: ['finance.bank.reconcile'],
      ACCOUNTANT: ['finance.bank.reconcile'],
    },
  },
  {
    // the fixed assets: the devices are kept by the accounts manager, the treasury
    // manager, HR and the moderator; buying, selling and scrapping (money) by the
    // treasury manager and the accounts manager (the CEO holds everything)
    id: 'fixed-assets',
    roles: {
      ACCOUNTS_MANAGER: ['assets.manage', 'assets.transact'],
      TREASURY_MANAGER: ['assets.manage', 'assets.transact'],
      HR: ['assets.manage'],
      MODERATOR: ['assets.manage'],
    },
  },
  {
    // the operation team edits its shipments' data; SCAN only the ones it registered
    id: 'operation-edits-shipments',
    roles: { OPERATION: ['shipments.basic.update'] },
  },
  {
    // Dec 2026: the CEO, the accounts manager and the accountant record every kind of
    // financial operation from the journal; the accountant from the bank only
    id: 'journal-all-2026-12',
    roles: {
      ACCOUNTS_MANAGER: [
        'finance.movements.create',
        'finance.custody.manage',
        'finance.custody.settle',
        'finance.bank.record',
        'finance.expenses.manage',
        'finance.collections.manage',
        'finance.parties.record',
        'finance.balances.view',
      ],
      ACCOUNTANT: ['finance.client-ledger.view'],
    },
  },
  {
    // Dec 2026: the shipment's notes, written by the operation team and Nafeza
    id: 'shipment-notes',
    roles: { OPERATION: ['shipments.notes'], NAFEZA: ['shipments.notes'] },
  },
  {
    // Dec 2026: confirming that a client's transfer or cheque reached the account
    id: 'collections-deposit',
    roles: {
      ACCOUNTS_MANAGER: ['finance.collections.deposit'],
      FINANCIAL_RELATIONS: ['finance.collections.deposit'],
    },
  },
  {
    // Dec 2026: sending the approved invoices to the tax portal (e-invoice)
    id: 'einvoice-submit',
    roles: {
      ACCOUNTS_MANAGER: ['finance.einvoice.submit'],
      FINANCIAL_RELATIONS: ['finance.einvoice.submit'],
      CLIENT_ACCOUNTANT: ['finance.einvoice.submit'],
    },
  },
  {
    // Dec 2026: the accounts manager and financial relations edit the issuing companies
    id: 'issuing-companies-edit',
    roles: {
      ACCOUNTS_MANAGER: ['settings.issuers'],
      FINANCIAL_RELATIONS: ['settings.issuers'],
    },
  },
  {
    // Dec 2026: «سجل التعديلات» inside each page, for the accounts manager and financial relations
    id: 'record-history',
    roles: {
      ACCOUNTS_MANAGER: ['audit.history'],
      FINANCIAL_RELATIONS: ['audit.history'],
    },
  },
  {
    // Dec 2026: attendance and actual working hours, for financial relations (and the CEO)
    id: 'users-attendance',
    roles: {
      FINANCIAL_RELATIONS: ['users.attendance'],
    },
  },
  {
    // Dec 2026: the clients' accounts on the client portal, for financial relations (and the CEO)
    id: 'client-portal-accounts',
    roles: {
      FINANCIAL_RELATIONS: ['clients.portal.manage'],
    },
  },
  {
    // Jan 2027: «طلب عهدة» from inside a shipment, to the general auditor
    id: 'custody-requests',
    roles: {
      OPERATION: ['custody.request'],
    },
  },
  {
    // Dec 2026: the shipment's approved invoices, a card of its documents tab
    id: 'shipment-invoices-card',
    roles: {
      CLIENT_ACCOUNTANT: ['shipments.invoices.view'],
      ACCOUNTS_MANAGER: ['shipments.invoices.view'],
      FINANCIAL_RELATIONS: ['shipments.invoices.view'],
    },
  },
  {
    // Dec 2026: cancelling money documents: the financial relations manager directly,
    // the accounts manager by a request the financial relations manager decides
    id: 'document-cancellations',
    roles: {
      FINANCIAL_RELATIONS: ['finance.cancel'],
      ACCOUNTS_MANAGER: ['finance.cancel.request'],
    },
  },
  {
    // Dec 2026: a cheque bounced after its deposit (and a bounce undone), unsettling a
    // shipment's settlement, and moving a shipment with collections to another client:
    // the accounts manager and financial relations (the move: financial relations)
    id: 'corrections-2026-12',
    roles: {
      ACCOUNTS_MANAGER: [
        'finance.collections.bounce',
        'finance.settlement.unsettle',
      ],
      FINANCIAL_RELATIONS: [
        'finance.collections.bounce',
        'finance.settlement.unsettle',
        'shipments.client.move',
      ],
    },
  },
  {
    // the special-case clients' (H.E) invoices and account: financial relations
    id: 'special-clients-2026-12',
    roles: {
      FINANCIAL_RELATIONS: [
        'finance.special.clients',
        'finance.special.approve',
      ],
    },
  },
  {
    // Dec 2026: the Nafeza follow-up of sea imports (its tab, the board, the ACID numbers)
    id: 'nafeza-follow-up-2026-12',
    roles: {
      NAFEZA: ['shipments.nafeza'],
      OPERATION: ['shipments.nafeza'],
    },
  },
];

/** The price lists the office started with; the CEO changes them later. */
const FEE_RATES = [
  { regime: 'TEMPORARY', firstContainer: 2600, extraContainer: 700 },
  { regime: 'FINAL', firstContainer: 3000, extraContainer: 700 },
] as const;

/** The kinds of client and factory papers the documents center starts with. */
/** The shipment papers to start from, per section (none required at first). */
const SHIPMENT_DOCUMENT_TYPES: {
  section: 'SHIPPING_AGENCY' | 'CUSTOMS' | 'TRANSPORT' | 'SCANS';
  names: string[];
}[] = [
  {
    section: 'SHIPPING_AGENCY',
    names: ['بوليصة الشحن', 'إذن التسليم (D/O)', 'فاتورة التوكيل الملاحي'],
  },
  {
    section: 'CUSTOMS',
    names: [
      'الفاتورة التجارية',
      'قائمة التعبئة',
      'شهادة المنشأ',
      'الشهادة الجمركية',
      'إيصال سداد الرسوم',
    ],
  },
  { section: 'TRANSPORT', names: ['بوليصة النقل', 'إذن الخروج'] },
  { section: 'SCANS', names: ['سكان المستندات'] },
];

const DOCUMENT_TYPES = [
  'السجل التجاري',
  'البطاقة الضريبية',
  'بطاقة قيد مستوردين',
  'سجل المصدرين',
  'شهادة ضريبة القيمة المضافة',
  'التوكيل الجمركي',
  'السجل الصناعي / رخصة التشغيل',
  'ترخيص المنطقة الحرة',
  'خطاب تحديث وضمان',
  'شهادة استيراد',
  'أخرى',
];

const SETTLEMENT_ITEMS: {
  name: string;
  price: number;
  perContainer?: boolean;
}[] = [
  { name: 'عرض الزراعة', price: 200 },
  { name: 'عرض الكيماويات', price: 300 },
  { name: 'عرض الحماية المدنية', price: 500 },
  { name: 'عرض أمن عام', price: 1000 },
  { name: 'عرض واردات', price: 500 },
  { name: 'عرض طاقة ذرية', price: 400 },
  { name: 'عرض مخدرات', price: 500 },
];

const CASH_BOXES = [
  { name: 'خزنة الجنيه', currency: 'EGP' },
  { name: 'خزنة الدولار', currency: 'USD' },
] as const;

const FREE_ZONES = [
  'منطقة حرة إسماعيلية',
  'إدارة جمرك الإسماعيلية',
  'إدارة جمرك العامرية',
  'إدارة جمرك بورسعيد مدينة حرة',
  'الإدارة الجمركية بالمنطقة الحرة ببورتوفيق',
  'اللجنة الجمركية للمنطقة الحرة بمدينة نصر',
  'المنطقة الحرة دمياط',
  'مدينة الإنتاج الإعلامي 6 أكتوبر',
  'جمرك المنطقة الحرة الأدبية',
];

const INSPECTION_AUTHORITIES = [
  'زراعة',
  'مخدرات',
  'واردات',
  'طاقة ذرية',
  'حماية مدنية',
];

/** English letters are kept in CAPITAL (see the uppercase_text migration). */
const U = (s: string) => s.toUpperCase();
/** Names as the shipping papers know them, where the library has another. */
const NAME_EN: Record<string, string> = { TR: 'TURKEY' };

/** Plain English letters: no accents (Türkiye → TURKIYE), straight apostrophes. */
const plain = (s: string) =>
  U(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019]/g, "'");

async function main() {
  await prisma.role.upsert({
    where: { name: 'CEO' },
    update: { isSystem: true },
    create: {
      name: 'CEO',
      description: 'كل الصلاحيات',
      permissions: [],
      isSystem: true,
    },
  });
  for (const role of ROLES) {
    // only create: never overwrite permissions the CEO has since changed
    await prisma.role.upsert({
      where: { name: role.name },
      update: {},
      create: role,
    });
  }
  // drop permissions that left the catalog, became CEO-only or the moderator's only
  for (const role of await prisma.role.findMany({
    where: { isSystem: false },
  })) {
    const kept = role.permissions.filter(
      (p) => isPermission(p) && mayHold(role.name, p),
    );
    if (kept.length !== role.permissions.length) {
      await prisma.role.update({
        where: { id: role.id },
        data: { permissions: kept },
      });
    }
  }

  const applied = await prisma.setting.findUnique({
    where: { key: 'seed.grants' },
  });
  const done = new Set((applied?.value as string[] | undefined) ?? []);
  for (const grant of GRANTS.filter((g) => !done.has(g.id))) {
    for (const [name, permissions] of Object.entries(grant.roles)) {
      const role = await prisma.role.findUnique({ where: { name } });
      if (!role) continue;
      const merged = [...new Set([...role.permissions, ...permissions])];
      await prisma.role.update({
        where: { id: role.id },
        data: { permissions: merged },
      });
    }
    for (const [name, permissions] of Object.entries(grant.revoke ?? {})) {
      const role = await prisma.role.findUnique({ where: { name } });
      if (!role) continue;
      await prisma.role.update({
        where: { id: role.id },
        data: {
          permissions: role.permissions.filter(
            (p) => !permissions.includes(p as Permission),
          ),
        },
      });
    }
    done.add(grant.id);
  }
  await prisma.setting.upsert({
    where: { key: 'seed.grants' },
    update: { value: [...done] },
    create: { key: 'seed.grants', value: [...done] },
  });

  for (const box of CASH_BOXES) {
    const exists = await prisma.moneyAccount.findFirst({
      where: { type: 'CASH', currency: box.currency },
    });
    if (!exists) {
      await prisma.moneyAccount.create({ data: { ...box, type: 'CASH' } });
    }
  }

  // the price lists: only when empty, never over the CEO's prices
  for (const rate of FEE_RATES) {
    await prisma.clearerFeeRate.upsert({
      where: { regime: rate.regime },
      update: {},
      create: rate,
    });
  }
  if ((await prisma.partyDocumentType.count()) === 0) {
    await prisma.partyDocumentType.createMany({
      data: DOCUMENT_TYPES.map((name) => ({ name: U(name) })),
      skipDuplicates: true,
    });
  }
  // the Nafeza lists, once each (the team adds, renames and stops items later)
  const NAFEZA_LISTS: Record<NafezaList, [string, boolean][]> = {
    CONTRACT_TERM: [
      ['CIF', false],
      ['CFR', false],
      ['FOB', true],
      ['EX-W', true],
    ],
    AGREEMENT: [
      ['النظام الأساسي', false],
      ['اتفاقية الشراكة المصرية الأوروبية', false],
      ['تونس', false],
      ['ليبيا', false],
      ['سوريا', false],
      ['المغرب', false],
      ['تجارة طائرات مدنية', false],
      ['السوق المشتركة للشرق والجنوب الأفريقي', false],
      ['العراق', false],
      ['فلسطين', false],
      ['تيسير التبادل التجاري بين الدول العربية', false],
      ['بروتوكول المناطق الصناعية المؤهلة', false],
      ['اتفاقية تركيا', false],
      ['اتفاقية أغادير', false],
      ['الأفتا', false],
      ['اتفاقية أمريكا اللاتينية الميركوسور', false],
      ['السودان', false],
      ['لبنان', false],
      ['نظام الجات', false],
      ['الأردن', false],
      ['GSTP', false],
      ['اتفاقية بريطانيا', false],
      ['حرة أفريقيا أ', false],
      ['حرة أفريقيا ب', false],
      ['اتفاقية صربيا', false],
    ],
    HOLD_TYPE: [
      ['انتظار المتعامل', false],
      ['انتظار موافقات رقابية', false],
      ['انتظار ميعاد كشف', false],
      ['انتظار نتيجة تحليل', false],
      ['انتظار تأشيرة إعفاءات', false],
      ['انتظار قبول الضريبية', false],
      ['انتظار السداد', false],
    ],
    ATTACHMENT: [
      ['الفاتورة التجارية', true],
      ['قائمة التعبئة', true],
      ['البوليصة', true],
      ['EUR 1', false],
    ],
    // the old checks, replaced by «مستندات تشغيل الشهادة»
    EXAM_CHECK: [],
    DOC_CHECK: [],
    CERT_DOC: [
      ['محضر حجز عينة', false],
      ['كشف سماح استخلاص مؤقت', false],
      ['علم وزن', false],
      ['ملحق 4', false],
      ['تعهد إسرائيل', false],
      ['تعهد مكن', false],
      ['فاتورة مختومة من الهيئة العامة للاستثمار', false],
      ['كتالوج الأصناف', false],
    ],
  };
  for (const [list, rows] of Object.entries(NAFEZA_LISTS) as [
    NafezaList,
    [string, boolean][],
  ][]) {
    if (await prisma.nafezaListItem.count({ where: { list } })) continue;
    await prisma.nafezaListItem.createMany({
      data: rows.map(([name, isDefault], i) => ({
        list,
        name,
        isDefault,
        sortOrder: i + 1,
      })),
      skipDuplicates: true,
    });
  }
  // «أغراض التحويل»: the office's list, once (renamed or added ones stay as they are)
  if ((await prisma.transferPurpose.count()) === 0) {
    const purposes = [
      ['تفريغ', true],
      ['تعديل إذن', true],
      ['حراسة', true],
      ['غرامة', true],
      ['صرف', true],
      ['أرضيات', false],
      ['تخليص', false],
    ] as const;
    for (const [i, [name, isActive]] of purposes.entries())
      await prisma.transferPurpose.create({
        data: { name, isActive, sortOrder: i + 1 },
      });
  }
  if ((await prisma.settlementItem.count()) === 0) {
    for (const [i, item] of SETTLEMENT_ITEMS.entries()) {
      const type = await prisma.expenseType.upsert({
        where: { scope_name: { scope: 'SHIPMENT', name: U(item.name) } },
        update: {},
        create: { scope: 'SHIPMENT', name: U(item.name) },
      });
      await prisma.settlementItem.create({
        data: {
          name: U(item.name),
          price: item.price,
          perContainer: item.perContainer ?? false,
          sortOrder: i + 1,
          expenseTypeId: type.id,
        },
      });
    }
  }

  if ((await prisma.shipmentDocumentType.count()) === 0) {
    await prisma.shipmentDocumentType.createMany({
      data: SHIPMENT_DOCUMENT_TYPES.flatMap((g) =>
        g.names.map((name, i) => ({
          section: g.section,
          name,
          sortOrder: i + 1,
        })),
      ),
      skipDuplicates: true,
    });
  }

  // what the visa card pays: the yards (أرضيات) to start with
  if ((await prisma.expenseType.count({ where: { cardItem: true } })) === 0) {
    await prisma.expenseType.upsert({
      where: { scope_name: { scope: 'SHIPMENT', name: 'أرضيات' } },
      update: { cardItem: true },
      create: { scope: 'SHIPMENT', name: 'أرضيات', cardItem: true },
    });
  }

  // the receipt names on the transport suppliers' invoices (their prices change each time)
  if ((await prisma.transportReceiptItem.count()) === 0) {
    const names = [
      'توكيل',
      'ميزان',
      'إشعاع',
      'محافظة',
      'نفق',
      'كارتة طريق',
      'علم وزن',
      'ساحة انتظار',
      'غسيل',
      'هيئة',
      'جيش',
      'زيادة وزن',
      'نباطشية',
      'تعتيق',
      'لا مانع',
    ];
    await prisma.transportReceiptItem.createMany({
      data: [
        ...names.map((name) => ({ name })),
        { name: 'إكراميات', notBillable: true },
      ],
      skipDuplicates: true,
    });
  }
  // the container weight: on the transport settlement at a fixed price per container
  await prisma.transportReceiptItem.upsert({
    where: { name: 'مصاريف وزن الحاوية' },
    update: {},
    create: { name: 'مصاريف وزن الحاوية', price: 2500, perContainer: true },
  });

  // إكراميات: out of the custody, not billed to the client
  if (
    (await prisma.expenseType.count({ where: { notBillable: true } })) === 0
  ) {
    await prisma.expenseType.upsert({
      where: { scope_name: { scope: 'SHIPMENT', name: 'إكراميات' } },
      update: { notBillable: true },
      create: { scope: 'SHIPMENT', name: 'إكراميات', notBillable: true },
    });
  }

  for (const name of FREE_ZONES) {
    await prisma.freeZone.upsert({
      where: { name: U(name) },
      update: {},
      create: { name: U(name) },
    });
  }
  for (const name of INSPECTION_AUTHORITIES) {
    await prisma.inspectionAuthority.upsert({
      where: { name: U(name) },
      update: {},
      create: { name: U(name) },
    });
  }
  await prisma.setting.upsert({
    where: { key: 'company' },
    update: {},
    create: {
      key: 'company',
      value: {
        name: 'HAMMER LINE Shipping & Logistics',
        address:
          '27 Abdel Hamid Badawy St., Off Chamollion, Al-Azarita, Alexandria, Egypt',
        taxNumber: '655-517-626',
        crNumber: '11731',
      },
    },
  });

  await seedLookups();
  await seedCeo();
}

async function seedLookups() {
  countries.registerLocale(arabic);
  countries.registerLocale(english);
  for (const code of Object.keys(countries.getAlpha2Codes())) {
    const nameEn = countries.getName(code, 'en') ?? code;
    const nameAr = countries.getName(code, 'ar') ?? nameEn;
    await prisma.country.upsert({
      where: { code },
      update: {},
      create: { code, nameAr, nameEn: NAME_EN[code] ?? plain(nameEn) },
    });
  }
  const countryId = new Map(
    (await prisma.country.findMany()).map((c) => [c.code, c.id]),
  );

  const ports: {
    name: string;
    code: string | null;
    kind: 'SEA' | 'AIR';
    country: string;
  }[] = [
    ...EGYPT_SEA_PORTS.map(([name, code]) => ({
      name,
      code,
      kind: 'SEA' as const,
      country: 'EG',
    })),
    ...EGYPT_AIRPORTS.map(([name, code]) => ({
      name,
      code,
      kind: 'AIR' as const,
      country: 'EG',
    })),
    ...WORLD_SEA_PORTS.map(([name, code]) => ({
      name,
      code,
      kind: 'SEA' as const,
      country: code.slice(0, 2),
    })),
    ...WORLD_AIRPORTS.map(([name, code, country]) => ({
      name,
      code,
      kind: 'AIR' as const,
      country,
    })),
  ];
  for (const port of ports) {
    await prisma.port.upsert({
      where: { kind_name: { kind: port.kind, name: U(port.name) } },
      update: {},
      create: {
        name: U(port.name),
        code: port.code,
        kind: port.kind,
        countryId: countryId.get(port.country)!,
        isEgyptian: port.country === 'EG',
      },
    });
  }

  // more ports and airports: only where no row has that name or that code yet (the
  // users may have added a port by hand, under another spelling)
  {
    const have = await prisma.port.findMany({
      select: { kind: true, name: true, code: true },
    });
    const names = new Set(have.map((p) => `${p.kind}:${U(p.name)}`));
    const codes = new Set(have.flatMap((p) => (p.code ? [p.code] : [])));
    const more = [
      ...MORE_SEA_PORTS.map(([name, code, country]) => ({
        name,
        code,
        country,
        kind: 'SEA' as const,
      })),
      ...MORE_AIRPORTS.map(([name, code, country]) => ({
        name,
        code,
        country,
        kind: 'AIR' as const,
      })),
    ];
    const rows = more.filter(
      (p) =>
        !names.has(`${p.kind}:${U(p.name)}`) &&
        !(p.code && codes.has(p.code)) &&
        countryId.has(p.country),
    );
    for (const p of rows) {
      names.add(`${p.kind}:${U(p.name)}`);
      if (p.code) codes.add(p.code);
    }
    // every sea port (UN/LOCODE) and scheduled airport (IATA) of the world: by its code;
    // a name another place has already takes its country after it. Egypt's own list
    // stays as the office keeps it.
    const world = [
      ...portLines(LOCODE_SEA_PORTS).map(([name, code, country]) => ({
        name,
        code,
        country,
        kind: 'SEA' as const,
      })),
      ...portLines(IATA_AIRPORTS).map(([name, code, country]) => ({
        name,
        code,
        country,
        kind: 'AIR' as const,
      })),
    ];
    for (const p of world) {
      if (p.country === 'EG' || codes.has(p.code) || !countryId.has(p.country))
        continue;
      let name = U(p.name);
      if (names.has(`${p.kind}:${name}`)) name = U(`${p.name}, ${p.country}`);
      if (names.has(`${p.kind}:${name}`)) continue;
      names.add(`${p.kind}:${name}`);
      codes.add(p.code);
      rows.push({ ...p, name });
    }
    for (let i = 0; i < rows.length; i += 2000)
      await prisma.port.createMany({
        data: rows.slice(i, i + 2000).map((p) => ({
          name: U(p.name),
          code: p.code,
          kind: p.kind,
          countryId: countryId.get(p.country)!,
          isEgyptian: false,
        })),
        skipDuplicates: true,
      });
  }

  // the two companies the invoices are issued in the name of, as registered on the tax
  // portal (from their e-invoices); each only when no company has its tax number yet
  // (then it is edited from the company settings). HAMMER LINE keeps the settings' name
  // and address.
  {
    const have = new Set(
      (
        await prisma.issuingCompany.findMany({ select: { taxNumber: true } })
      ).map((c) => c.taxNumber),
    );
    const company = (
      await prisma.setting.findUnique({ where: { key: 'company' } })
    )?.value as { name?: string; address?: string } | undefined;
    const companies = [
      {
        name: company?.name || 'HAMMER LINE Shipping & Logistics',
        address: company?.address ?? '',
        crNumber: '25300',
        taxNumber: '772516634',
        etaName: 'هامر لاين للخدمات اللوجستيه',
        activityCode: '4923',
        governorate: 'الاسكندريه',
        city: 'الاسكندرية',
        street: 'تنظيم ورقم27صفيحه ش السلطان عبدالعزيزالازاريطه باب شرق',
        buildingNumber: '39',
        clearanceItemCode: 'EG-772516634-EG-772516634-C',
        truckingItemCode: 'EG-772516634-EG-92347265-N',
        sortOrder: 1,
      },
      {
        name: 'HORUS NEW Shipping & Logistics',
        crNumber: '11731',
        taxNumber: '655517626',
        etaName: 'شركة حورس نيو لوجيستك ش ذ',
        activityCode: '5229',
        governorate: 'الاسكندرية',
        city: 'الاسكندرية',
        street: 'ش المستشفى الايطالى الدور الثالث محرم بك الاسكندرية',
        buildingNumber: '35',
        clearanceItemCode: 'EG-655517626-2',
        truckingItemCode: 'EG-655517626-3',
        sortOrder: 2,
      },
    ];
    await prisma.issuingCompany.createMany({
      data: companies.filter((c) => !have.has(c.taxNumber)),
      skipDuplicates: true,
    });
  }

  // the trucking groups of the Egyptian sea ports (only where none is set yet)
  for (const [name, group] of Object.entries(PORT_TRANSPORT_GROUPS)) {
    await prisma.port.updateMany({
      where: { kind: 'SEA', name: U(name), transportGroup: null },
      data: { transportGroup: group },
    });
  }
  for (const name of ZONES) {
    await prisma.zone.upsert({ where: { name }, update: {}, create: { name } });
  }
  if ((await prisma.transportSupplier.count()) === 0) {
    for (const name of TRANSPORT_SUPPLIERS)
      await prisma.transportSupplier.create({ data: { name } });
    const suppliers = new Map(
      (await prisma.transportSupplier.findMany()).map((x) => [x.name, x.id]),
    );
    for (const [i, r] of TRANSPORT_RULES.entries()) {
      await prisma.transportRule.create({
        data: {
          sortOrder: i + 1,
          direction: r.direction,
          mode: r.mode,
          loadType: r.loadType,
          portGroup: r.portGroup,
          supplierId: suppliers.get(r.supplier)!,
        },
      });
    }
  }

  const carriers = [
    ...SHIPPING_LINES.map((name, i) => ({
      name,
      kind: 'SEA' as const,
      sortOrder: i + 1,
    })),
    ...AIRLINES.map((name, i) => ({
      name,
      kind: 'AIR' as const,
      sortOrder: i + 1,
    })),
  ];
  for (const { name, kind, sortOrder } of carriers) {
    // only create: the CEO may have reordered the list since
    await prisma.carrier.upsert({
      where: { kind_name: { kind, name: U(name) } },
      update: {},
      create: { name: U(name), kind, sortOrder },
    });
  }
  // more lines and airlines, after those (a name the users wrote another way, such as
  // with or without spaces, is not added twice)
  {
    const squash = (s: string) => U(s).replace(/[^A-Z0-9]/g, '');
    const have = new Set(
      (
        await prisma.carrier.findMany({ select: { kind: true, name: true } })
      ).map((c) => `${c.kind}:${squash(c.name)}`),
    );
    const more = [
      ...MORE_SHIPPING_LINES.map((name, i) => ({
        name,
        kind: 'SEA' as const,
        sortOrder: SHIPPING_LINES.length + i + 1,
      })),
      ...MORE_AIRLINES.map((name, i) => ({
        name,
        kind: 'AIR' as const,
        sortOrder: AIRLINES.length + i + 1,
      })),
    ];
    await prisma.carrier.createMany({
      data: more
        .filter((c) => !have.has(`${c.kind}:${squash(c.name)}`))
        .map((c) => ({
          name: U(c.name),
          kind: c.kind,
          sortOrder: c.sortOrder,
        })),
      skipDuplicates: true,
    });
  }
  // the big lines' tracking pages ({no}: the container or bill number), editable later
  const TRACKING_URLS: Record<string, string> = {
    MAERSK: 'https://www.maersk.com/tracking/{no}',
    MSC: 'https://www.msc.com/en/track-a-shipment?trackingNumber={no}',
    'CMA CGM':
      'https://www.cma-cgm.com/ebusiness/tracking/search?SearchBy=Container&Reference={no}',
    'HAPAG-LLOYD':
      'https://www.hapag-lloyd.com/en/online-business/track/track-by-container-solution.html?container={no}',
  };
  // forwarders (NVOCC): the shipment names the line that carries their boxes
  await prisma.carrier.updateMany({
    where: {
      kind: 'SEA',
      name: {
        in: [
          'ALTUN',
          'EFS',
          'KITA LOGISTICS',
          'MCL',
          'MLH',
          'STAR CONCORD',
          'UNIFREIGHT',
          'EL FATTH',
          'SEA GLORY',
          'TRANSMAR',
          'B&G',
          'SACO',
          'SACCO',
        ],
      },
    },
    data: { isForwarder: true },
  });
  for (const [name, trackingUrl] of Object.entries(TRACKING_URLS)) {
    await prisma.carrier.updateMany({
      where: { kind: 'SEA', name, trackingUrl: null },
      data: { trackingUrl },
    });
  }

  // سماح الحراسة by yard: the Nafeza data fills the shipment's storage free days from it
  const YARD_FREE_DAYS: Record<string, number> = {
    'EGALY:حاويات الإسكندرية': 5,
    'EGALY:تحيا مصر': 6,
    'EGALY:صينية الإسكندرية': 7,
  };
  for (const group of STORAGE_YARDS) {
    const port = await prisma.port.findFirstOrThrow({
      where: {
        kind: group.kind,
        OR: [{ code: group.port }, { name: U(group.port) }],
      },
    });
    for (const name of group.names) {
      await prisma.storageYard.upsert({
        where: { kind_name: { kind: group.kind, name: U(name) } },
        update: {},
        create: {
          name: U(name),
          kind: group.kind,
          portId: port.id,
          storageFreeDays: YARD_FREE_DAYS[`${group.port}:${name}`],
        },
      });
    }
  }
}

async function seedCeo() {
  const ceoRole = await prisma.role.findUniqueOrThrow({
    where: { name: 'CEO' },
  });
  const existing = await prisma.user.count({
    where: { roleId: ceoRole.id, deletedAt: null },
  });
  if (existing > 0) return;

  const email = process.env.SEED_CEO_EMAIL;
  const password = process.env.SEED_CEO_PASSWORD;
  if (!email || !password) {
    console.warn(
      'No CEO account yet: set SEED_CEO_EMAIL and SEED_CEO_PASSWORD and run the seed again.',
    );
    return;
  }
  const ceoEmail = email.trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+@hammerline\.com$/.test(ceoEmail)) {
    throw new Error(
      `SEED_CEO_EMAIL "${email}" is not valid: it must be name@hammerline.com, with no spaces.`,
    );
  }
  const passwordHash = await hash(password, ARGON2_OPTIONS);
  // the employee and the account together, or neither; an employee left by an
  // earlier failed run is reused
  await prisma.$transaction(async (tx) => {
    const employee =
      (await tx.employee.findFirst({
        where: { code: 'CEO', deletedAt: null, users: { none: {} } },
      })) ??
      (await tx.employee.create({
        data: {
          code: 'CEO',
          fullName: process.env.SEED_CEO_NAME || 'CEO',
          nationalId: process.env.SEED_CEO_NATIONAL_ID || '00000000000000',
          phone: '',
          department: 'MANAGEMENT',
          jobTitle: 'CEO',
          hireDate: new Date(),
        },
      }));
    await tx.user.create({
      data: {
        email: ceoEmail,
        passwordHash,
        roleId: ceoRole.id,
        accountType: 'EMPLOYEE',
        employeeId: employee.id,
      },
    });
  });
  console.log(`Created CEO account ${email}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
