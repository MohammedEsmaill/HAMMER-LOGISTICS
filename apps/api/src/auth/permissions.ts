/**
 * The catalog of every permission in the system. Roles store a subset of these keys;
 * the CEO picks them per role from this list.
 */
export const PERMISSIONS = {
  'roles.manage': 'إدارة الأدوار والصلاحيات',
  'users.manage': 'إدارة المستخدمين',
  'users.attendance': 'الحضور وساعات العمل الفعلية لكل مستخدم',
  'users.signatures': 'رفع توقيعات المستخدمين التي تظهر على الفواتير',
  'employees.manage': 'إدارة الموظفين',
  'employees.salary.view': 'عرض المرتبات',
  'clearers.manage': 'إدارة المستخلصين وأسعار أتعابهم',
  'clients.view': 'عرض العملاء والمصانع',
  'clients.manage': 'إدارة العملاء والمصانع والكوتيشن',
  'clients.portal.manage':
    'حسابات العملاء على بوابة العملاء (إضافة، إيقاف، إعادة كلمة السر)',
  'lookups.add': 'إضافة عناصر للقوائم الثابتة (موانئ، خطوط، ساحات...)',
  'lookups.manage': 'تعديل وحذف عناصر القوائم الثابتة',
  'shipments.view.all': 'عرض كل الشحنات',
  'shipments.view.own': 'عرض الشحنات المسؤول عنها فقط',
  'shipments.create': 'تسجيل شحنة جديدة',
  'shipments.basic.update': 'تعديل البيانات الأساسية والحاويات',
  'shipments.operation.update': 'تعديل اسم المركب والـ ETA',
  'shipments.customs.update': 'تعديل تاب النافذة والعروض الرقابية',
  'shipments.nafeza':
    'متابعة النافذة للوارد البحري: تبويب النافذة ولوحة المتابعة وأرقام ACID',
  'shipments.notes': 'كتابة ملاحظات الشحنة',
  'shipments.stage.operation': 'تحريك مراحل التشغيل',
  'shipments.stage.customs': 'تحريك مراحل النافذة',
  'shipments.reassign': 'تغيير موظف الأوبريشن على شحنة',
  'shipments.documents.upload': 'رفع مستندات الشحنة',
  'shipments.documents.delete': 'حذف مستندات الشحنة',
  'shipments.invoices.view':
    'فواتير الشحنة المعتمدة في تاب المستندات (كارت «الفواتير»)',
  'audit.view': 'عرض سجل العمليات',
  'audit.history':
    'سجل التعديلات داخل كل صفحة (الشحنة، حساب الشحنة، العمليات، اليومية…)',
  'documents.view.all': 'مركز المستندات: كل العملاء',
  'documents.view.own': 'مركز المستندات: عملائي فقط',
  'documents.manage': 'رفع وتعديل وحذف مستندات العملاء والمصانع',
  'finance.accounts.manage': 'إضافة وتعديل وإيقاف الحسابات البنكية',
  'finance.balances.view': 'عرض أرصدة الخزن والبنوك وحركتها',
  'finance.movements.create':
    'تسجيل التحويلات والمعاملات الأخرى على الخزن والبنوك',
  'finance.review': 'مراجعة الحركات المالية (المراجع العام)',
  'finance.manager_approve':
    'موافقة مدير الحسابات (الدورة القديمة، غير مستخدمة)',
  'finance.approve': 'الاعتماد النهائي للحركات المالية (مدير الحسابات)',
  'finance.approved.edit':
    'المدير التنفيذي: تعديل كل شيء في أي وقت (يبقى المعتمد معتمداً)',
  'finance.edit.approved':
    'تعديل الحركات المالية بعد اعتمادها (العهد والتصفيات وإيصالات الفيزا والمصروفات والتحويلات…) — ترجع للمراجعة بعد التعديل',
  'finance.edit.closed-day':
    'تعديل معاملات اليوميات المغلقة (الأيام السابقة) وإعادة فتح يومية',
  'finance.edit.closed-month': 'تعديل معاملات الشهور المالية المقفولة',
  'finance.invoices.edit':
    'تعديل فواتير الشحنة بعد اعتمادها وإعادة فتح حسابها، حتى بعد التحصيل',
  'shipments.client.move':
    'نقل شحنة عليها تحصيلات إلى عميل آخر (تنتقل معها تحصيلاتها)',
  'finance.special.clients':
    'حسابات عملاء الحالة الخاصة: رؤية فواتيرهم وكشفهم وإصدار فواتيرهم',
  'finance.special.approve':
    'اعتماد فواتير عملاء الحالة الخاصة (وما يصدره بنفسه يُعتمد فوراً)',
  'shipments.edit.invoiced':
    'تعديل بيانات الشحنة بعد إصدار فواتيرها (الحاويات، البوالص، رقم 46، المصنع…)',
  'finance.cancel': 'إلغاء حركة مالية مباشرة، والبت في طلبات الإلغاء',
  'finance.cancel.request':
    'طلب إلغاء حركة مالية (يعتمده مدير العلاقات المالية)',
  'finance.payroll.manage': 'صرف المرتبات والسلف وكشوف السلف',
  'finance.expenses.manage': 'صرف المصاريف العمومية',
  'finance.expenses.report': 'تقرير المصاريف العمومية',
  'finance.custody.manage': 'صرف العهد',
  'custody.request': 'طلب عهدة للمستخلص من داخل الشحنة',
  'finance.custody.settle': 'تصفية العهد',
  'finance.fees.pay': 'صرف أتعاب المستخلصين',
  'finance.fees.adjust': 'تعديل أتعاب مستخلص على شحنة (تسوية)',
  'finance.ledgers.view': 'كشوف حساب المستخلصين والمندوبين',
  'finance.ledger.own': 'كشف حسابي (للمستخلص)',
  'finance.shipment-account.view': 'عرض حساب الشحنة والـ STATEMENT والفواتير',
  'finance.statement.manage':
    'كشف حساب الشحنة: إنهاؤه وإصدار فواتير العميل وطباعتها',
  'finance.collections.manage': 'تسجيل التحصيل من العملاء',
  'finance.collections.deposit': 'تأكيد إيداع التحويلات والشيكات في الحساب',
  'finance.collections.bounce':
    'تسجيل ارتداد شيك بعد تأكيد إيداعه، والتراجع عن ارتداد سُجّل بالخطأ',
  'finance.settlement.unsettle':
    'فك تصفية شحنة (ترجع عهدها مفتوحة لتصحيح مبلغ عهدة أو بنود التصفية)',
  'finance.einvoice.submit':
    'إرسال الفواتير إلى منظومة الفاتورة الإلكترونية ومتابعة حالتها',
  'finance.client-ledger.view': 'كشوف حساب العملاء',
  'finance.profit.view':
    'ربحية الشحنات (الإيراد والتكلفة وصافي الربح لكل شحنة)',
  'finance.journal.view': 'عرض اليوميات والتقارير المالية',
  'finance.gl.view': 'دليل الحسابات وميزان المراجعة ودفتر الأستاذ العام',
  'finance.months.close': 'قفل الشهور المالية',
  'finance.bank.reconcile': 'تسوية الحسابات البنكية مع كشف البنك',
  'assets.manage': 'الأصول الثابتة: تسجيل الأجهزة وتعديل بياناتها ومن يحوزها',
  'assets.transact': 'الأصول الثابتة: شراء وبيع وتكهين (تتضمن مبالغ مالية)',
  'finance.prices.manage': 'تعديل أسعار أتعاب المستخلص وبنود التصفية',
  'finance.bank.record': 'تسجيل الصرف من الحسابات البنكية (التحويلات والشيكات)',
  'finance.parties.view': 'عرض الحسابات الداخلية (الشركات الشقيقة والملاك)',
  'finance.parties.record': 'تسجيل حركة الحسابات الداخلية',
  'finance.parties.manage': 'إضافة وتعديل جهات الحسابات الداخلية',
  'settings.manage': 'إعدادات الشركة (بيانات الفواتير)',
  'settings.issuers':
    'تعديل بيانات الشركات المُصدِرة للفواتير (الطباعة والفاتورة الإلكترونية)',
  'notifications.manage': 'ربط واتساب وإدارة إشعارات مجموعة الموظفين',
  'backups.manage': 'النسخ الاحتياطي واسترجاع البيانات',
  'records.own_only': 'يعدّل ما سجّله فقط (بيانات الشحنة ومستنداتها)',
} as const;

export type Permission = keyof typeof PERMISSIONS;

export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

/** The moderator role: it alone (beside the CEO) may hold the permissions below. */
export const MODERATOR_ROLE = 'MODERATOR';

/** Held by the CEO and the moderator role only. */
export const MODERATOR_PERMISSIONS: ReadonlySet<Permission> = new Set([
  'clearers.manage',
  'shipments.reassign',
  'finance.prices.manage',
  'finance.accounts.manage',
  'finance.parties.manage',
  'users.signatures',
]);

/**
 * The head manager (second after the CEO) holds everything but managing roles and
 * approving: he sees the financial operations and their approvals, and approves none.
 */
export const HEAD_MANAGER_ROLE = 'HEAD_MANAGER';
export const NOT_HEAD_MANAGER: ReadonlySet<Permission> = new Set([
  'roles.manage',
  'finance.cancel',
  'finance.review',
  'finance.manager_approve',
  'finance.approve',
  'finance.approved.edit',
  // a restriction, not a right
  'records.own_only',
]);

/**
 * TESTER: the staff trying the system out. Everything but the master data, the
 * system's own settings and closing months; it edits only what its user recorded.
 */
export const TESTER_ROLE = 'TESTER';
export const NOT_TESTER: ReadonlySet<Permission> = new Set([
  'roles.manage',
  'users.manage',
  'users.signatures',
  'settings.manage',
  'settings.issuers',
  'audit.history',
  'users.attendance',
  'notifications.manage',
  'backups.manage',
  'finance.months.close',
  'finance.approved.edit',
  'finance.edit.approved',
  'finance.collections.bounce',
  'finance.settlement.unsettle',
  'shipments.client.move',
  'finance.special.clients',
  'finance.special.approve',
  'finance.edit.closed-day',
  'finance.edit.closed-month',
  'finance.invoices.edit',
  'shipments.edit.invoiced',
  'finance.cancel',
  'finance.fees.adjust',
  'clients.manage',
  'employees.manage',
  'clearers.manage',
  'lookups.add',
  'lookups.manage',
  'finance.prices.manage',
  'finance.accounts.manage',
  'finance.parties.manage',
  'documents.manage',
  'assets.manage',
  'shipments.reassign',
  // the "own" views are for who sees part only
  'shipments.view.own',
  'documents.view.own',
  'finance.ledger.own',
]);

/** Whether a role may hold a permission (the CEO role holds them all). */
export const mayHold = (roleName: string, p: Permission) =>
  roleName === HEAD_MANAGER_ROLE
    ? !NOT_HEAD_MANAGER.has(p)
    : !CEO_ONLY_PERMISSIONS.has(p) &&
      (!MODERATOR_PERMISSIONS.has(p) || roleName === MODERATOR_ROLE);

/** Held only by the system (CEO) role: no other role may be given these. */
export const CEO_ONLY_PERMISSIONS: ReadonlySet<Permission> = new Set([
  'roles.manage',
  'finance.approved.edit',
  'finance.fees.adjust',
  'notifications.manage',
  'backups.manage',
]);

/** Who may edit a financial document after its approval (the CEO, or the grantable right). */
export const EDIT_APPROVED: Permission[] = [
  'finance.approved.edit',
  'finance.edit.approved',
];

export function isPermission(value: string): value is Permission {
  return value in PERMISSIONS;
}
