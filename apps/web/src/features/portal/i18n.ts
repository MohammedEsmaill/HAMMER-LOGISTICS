import { useSyncExternalStore } from 'react';
import { STAGE_LABELS } from '@/features/shipments/rules';

/** The client portal's two languages: Arabic (the default) and English, switched by the client. */
export type Lang = 'ar' | 'en';

const KEY = 'hl-portal-lang';
const listeners = new Set<() => void>();

function read(): Lang {
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'ar';
  } catch {
    return 'ar';
  }
}

let current: Lang = read();

/** Sets the page's language and direction to the portal's. */
export function applyLang(lang: Lang = current) {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
}

export function setLang(lang: Lang) {
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // a private window: kept for this visit only
  }
  applyLang(lang);
  listeners.forEach((l) => l());
}

export function useLang(): Lang {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}

const T = {
  portal: { ar: 'بوابة العملاء', en: 'Client portal' },
  shipments: { ar: 'شحناتي', en: 'My shipments' },
  invoices: { ar: 'الفواتير', en: 'Invoices' },
  statement: { ar: 'كشف الحساب', en: 'Account statement' },
  logout: { ar: 'خروج', en: 'Sign out' },
  changePassword: { ar: 'تغيير كلمة السر', en: 'Change password' },
  currentPassword: { ar: 'كلمة السر الحالية', en: 'Current password' },
  newPassword: { ar: 'كلمة السر الجديدة', en: 'New password' },
  confirmPassword: { ar: 'تأكيد كلمة السر الجديدة', en: 'Confirm the new password' },
  passwordRule: { ar: '8 أحرف على الأقل، فيها حروف وأرقام', en: 'At least 8 characters, letters and digits' },
  passwordsDiffer: { ar: 'كلمتا السر غير متطابقتين', en: 'The passwords do not match' },
  mustChange: {
    ar: 'هذه كلمة سر مؤقتة: اختر كلمة سر جديدة لحسابك قبل المتابعة.',
    en: 'This is a temporary password: choose a new one for your account to continue.',
  },
  passwordChanged: { ar: 'تم تغيير كلمة السر: سجّل الدخول بها', en: 'Password changed: sign in with it' },
  save: { ar: 'حفظ', en: 'Save' },
  cancel: { ar: 'إلغاء', en: 'Cancel' },
  search: { ar: 'ابحث برقم الملف أو البوليصة أو الحاوية', en: 'Search by file, B/L or container number' },
  all: { ar: 'الكل', en: 'All' },
  active: { ar: 'جارية', en: 'In progress' },
  done: { ar: 'منتهية', en: 'Completed' },
  noShipments: { ar: 'لا توجد شحنات', en: 'No shipments' },
  noInvoices: { ar: 'لا توجد فواتير معتمدة بعد', en: 'No approved invoices yet' },
  file: { ar: 'رقم الملف', en: 'File no.' },
  bl: { ar: 'البوليصة', en: 'B/L' },
  factory: { ar: 'المصنع', en: 'Factory' },
  commodity: { ar: 'البضاعة', en: 'Commodity' },
  containers: { ar: 'الحاويات', en: 'Containers' },
  vessel: { ar: 'المركب', en: 'Vessel' },
  from: { ar: 'من', en: 'From' },
  to: { ar: 'إلى', en: 'To' },
  eta: { ar: 'الوصول المتوقع', en: 'ETA' },
  arrival: { ar: 'تاريخ الوصول', en: 'Arrival' },
  release: { ar: 'تاريخ الإفراج', en: 'Release' },
  deliveredToPort: { ar: 'التسليم للميناء', en: 'Delivered to port' },
  shipped: { ar: 'تاريخ الشحن', en: 'Shipped' },
  stage: { ar: 'المرحلة', en: 'Stage' },
  documents: { ar: 'المستندات', en: 'Documents' },
  noDocuments: { ar: 'لا توجد مستندات بعد', en: 'No documents yet' },
  SHIPPING_AGENCY: { ar: 'توكيلات ملاحية', en: 'Shipping agency' },
  SCANS: { ar: 'الصور الضوئية', en: 'Scans' },
  open: { ar: 'فتح', en: 'Open' },
  view: { ar: 'عرض', en: 'View' },
  print: { ar: 'طباعة / PDF', en: 'Print / PDF' },
  printAll: { ar: 'طباعة كل الفواتير / PDF', en: 'Print all invoices / PDF' },
  invoice: { ar: 'الفاتورة', en: 'Invoice' },
  type: { ar: 'النوع', en: 'Type' },
  date: { ar: 'التاريخ', en: 'Date' },
  total: { ar: 'الإجمالي', en: 'Total' },
  taxSerial: { ar: 'سيريال الضرائب', en: 'E-invoice serial' },
  shipment: { ar: 'الشحنة', en: 'Shipment' },
  details: { ar: 'تفاصيل الشحنة', en: 'Shipment details' },
  periodFrom: { ar: 'من تاريخ', en: 'From date' },
  periodTo: { ar: 'إلى تاريخ', en: 'To date' },
  billed: { ar: 'إجمالي الفواتير', en: 'Invoiced' },
  collected: { ar: 'المحصّل', en: 'Paid' },
  balance: { ar: 'الرصيد المستحق', en: 'Balance due' },
  advance: { ar: 'دفعة مقدمة', en: 'Advance' },
  opening: { ar: 'رصيد أول المدة', en: 'Opening balance' },
  description: { ar: 'البيان', en: 'Description' },
  debit: { ar: 'مدين', en: 'Debit' },
  credit: { ar: 'دائن', en: 'Credit' },
  runningBalance: { ar: 'الرصيد', en: 'Balance' },
  noLines: { ar: 'لا توجد حركات في هذه الفترة', en: 'No entries in this period' },
  excel: { ar: 'Excel', en: 'Excel' },
  importSea: { ar: 'وارد بحري', en: 'Sea import' },
  importAir: { ar: 'وارد جوي', en: 'Air import' },
  importFreeZone: { ar: 'وارد مناطق حرة', en: 'Free-zone import' },
  exportSea: { ar: 'صادر بحري', en: 'Sea export' },
  exportAir: { ar: 'صادر جوي', en: 'Air export' },
  loading: { ar: 'جارٍ التحميل…', en: 'Loading…' },
  close: { ar: 'إغلاق', en: 'Close' },
  fileUnavailable: { ar: 'الملف غير متاح حالياً، حاول مرة أخرى', en: 'The file is not available now; try again' },
  signInToOpen: { ar: 'سجّل الدخول لفتح هذا الملف', en: 'Sign in to open this file' },
  statementNote: {
    ar: 'يشمل الكشف الفواتير المعتمدة والمدفوعات المؤكدة فقط.',
    en: 'The statement covers approved invoices and confirmed payments only.',
  },
} as const;

export type TKey = keyof typeof T;

export function useT() {
  const lang = useLang();
  return (key: TKey) => T[key][lang];
}

/** Stage names in English (the Arabic ones are the system's own). */
const STAGES_EN: Record<string, string> = {
  REGISTERED: 'Registered',
  IN_TRANSIT: 'In transit',
  ARRIVED: 'Arrived',
  UNLOADING: 'Unloading',
  UNLOADED: 'Unloaded',
  RECEIVED_AT_WAREHOUSE: 'Received at warehouse',
  DO_COLLECTED: 'Delivery order collected',
  SUBMITTED: 'Declaration submitted',
  EXAMINATION: 'Under examination',
  INSPECTION: 'Under inspection',
  VALUATION: 'Valuation',
  APPROVAL_PENDING: 'Awaiting approval',
  APPROVED: 'Approved',
  DUTIES_PAID: 'Duties paid',
  RELEASE_DELIVERED: 'Release delivered',
  CLEARED: 'Cleared',
  DELIVERED_TO_PORT: 'Containers delivered to port',
  RELEASE_RECEIVED: 'Release received',
  SHIPPED: 'Shipped',
  ARRIVED_DESTINATION: 'Arrived at destination',
  DELIVERED_TO_IMPORTER: 'Delivered to importer',
};

export function stageName(stage: string, kind: string, lang: Lang): string {
  if (kind === 'EXPORT_AIR' && stage === 'DELIVERED_TO_PORT') return lang === 'ar' ? 'تم تسليم البضاعة للمطار' : 'Delivered to airport';
  if (lang === 'en') return STAGES_EN[stage] ?? stage.replace(/_/g, ' ').toLowerCase();
  return STAGE_LABELS[stage] ?? stage;
}

const KINDS: Record<string, TKey> = {
  IMPORT_SEA: 'importSea',
  IMPORT_AIR: 'importAir',
  IMPORT_FREE_ZONE: 'importFreeZone',
  EXPORT_SEA: 'exportSea',
  EXPORT_AIR: 'exportAir',
};
export const kindKey = (kind: string): TKey => KINDS[kind] ?? 'shipment';

/** A date as 2026/12/12, in either language. */
export const day = (iso: string | null | undefined) => (iso ? iso.slice(0, 10).split('-').join('/') : '—');

/** An amount with its currency, in the portal's language. */
export function amount(value: string | number, currency: string, lang: Lang) {
  const text = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value));
  if (lang === 'en') return `${currency} ${text}`;
  return `${text} ${currency === 'USD' ? '$' : 'ج'}`;
}
