import { ApprovalStatus } from '@prisma/client';
import { directLabel } from './direct-payments';
import { alertUsers, usersWithPermission } from '../inbox/alert-users';
import { isSeaImport } from '../nafeza/nafeza.service';
import { asNafeza } from '../nafeza/nafeza-state';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { SCAN_ROLE } from '../shipments/access-scope';
import { deliveryMissing } from '../shipments/export-containers';
import { missingDocuments } from '../shipments/shipment-documents.service';
import { finalStage, shipmentKind, stageLabel } from '../shipments/stages';
import { AuditService } from '../audit/audit.service';
import { PendingReceiptsService } from './pending-receipts.service';

type Db = Tx | PrismaService;

/** What a problem stops: the invoices (BLOCK), or nothing once confirmed (WARN). */
export type CheckLevel = 'BLOCK' | 'WARN';

/** The box on the issue screen that lets a problem through. */
export type CheckConfirm =
  | 'confirmPendingReceipts'
  | 'noSettlement'
  | 'confirmNoCertificate'
  | 'confirmEarlyStage'
  | 'confirmOpenRequests'
  | 'confirmNafeza';

/** One line of a problem and who can solve it. */
export interface CheckLine {
  text: string;
  owners: number[];
}

export interface CheckProblem {
  key: string;
  level: CheckLevel;
  title: string;
  lines: CheckLine[];
  /** who is told, in words: «المراجع العام»، «فريق النافذة» … */
  ownerLabel: string;
  /** where the one told fixes it */
  link: string;
  confirm?: CheckConfirm;
  /** the CEO alone may confirm it (the original receipts) */
  ceoOnly?: boolean;
}

export interface Precheck {
  problems: CheckProblem[];
  /** the checks that passed, in words */
  passed: string[];
}

const WAITING: ApprovalStatus[] = ['PENDING', 'REVIEWED', 'MANAGER_APPROVED'];
const money = (v: { toString(): string }, currency = 'EGP') =>
  `${Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${currency === 'USD' ? '$' : 'ج.م'}`;
const daysAgo = (d: Date) => {
  const n = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  return n < 1
    ? 'منذ اليوم'
    : n === 1
      ? 'منذ يوم'
      : n === 2
        ? 'منذ يومين'
        : `منذ ${n} ${n <= 10 ? 'أيام' : 'يوماً'}`;
};

/** A custody row in words: a shipping line transfer, a dollar transaction or a custody. */
const custodyKind = (c: { directTransfer: boolean; holderType: string }) =>
  c.directTransfer ? directLabel(c.holderType) : 'عهدة';

/** The rejected operations on the shipment, each with who recorded it (to correct it). */
export async function rejectedRows(db: Db, shipmentId: number) {
  return db.$queryRaw<{ ref: string; by: number }[]>`
    SELECT 'إيصال فيزا ' || coalesce("reference", '#' || "id") AS ref, "created_by" AS by FROM "card_payments"
     WHERE "shipment_id" = ${shipmentId} AND "approval_status" = 'REJECTED' AND "voided_at" IS NULL
    UNION ALL
    SELECT CASE WHEN "direct_transfer" THEN CASE WHEN "holder_type" = 'WAY_OUT' THEN 'معاملة دولاري ' WHEN "holder_type" = 'CUSTOMS_DUTY' THEN 'رسوم مدفوعة ' ELSE 'تحويل لخط ملاحي ' END ELSE 'عهدة ' END || "custody_no", "created_by" FROM "custodies"
     WHERE "shipment_id" = ${shipmentId} AND "approval_status" = 'REJECTED' AND "cancelled_at" IS NULL
    UNION ALL
    SELECT 'تصفية ' || "settlement_no", "created_by" FROM "clearer_settlements"
     WHERE "shipment_id" = ${shipmentId} AND "approval_status" = 'REJECTED'
    UNION ALL
    SELECT 'نسخة سماح ' || coalesce("reference", '#' || "id"), "created_by" FROM "permit_copies"
     WHERE "shipment_id" = ${shipmentId} AND "approval_status" = 'REJECTED'
    UNION ALL
    SELECT 'فاتورة مورد نقل ' || "invoice_no", "created_by" FROM "transport_claims"
     WHERE "shipment_id" = ${shipmentId} AND "approval_status" = 'REJECTED'`;
}

/**
 * (أ) The shipment's operations not approved yet: billed now, their amounts could still
 * change or be rejected. Each with its step: the general auditor's review, or the
 * accounts manager's approval. An open custody is left out (it stops the invoices itself).
 */
export async function waitingApproval(db: Db, shipmentId: number) {
  const where = { shipmentId, approvalStatus: { in: WAITING } };
  const pick = {
    approvalStatus: true,
    createdAt: true,
    clearer: { select: { fullName: true } },
  } as const;
  const [cards, custodies, settlements, copies, claims] = await Promise.all([
    db.cardPayment.findMany({
      where: { ...where, voidedAt: null },
      select: { ...pick, reference: true, id: true, amount: true },
    }),
    db.custody.findMany({
      where: { ...where, cancelledAt: null, status: { not: 'OPEN' } },
      select: {
        ...pick,
        custodyNo: true,
        amount: true,
        currency: true,
        directTransfer: true,
        holderType: true,
      },
    }),
    db.clearerSettlement.findMany({
      where: { ...where, status: { not: 'DRAFT' } },
      select: { ...pick, settlementNo: true },
    }),
    db.permitCopy.findMany({
      where,
      select: { ...pick, reference: true, id: true, amount: true },
    }),
    db.transportClaim.findMany({
      where,
      select: {
        approvalStatus: true,
        createdAt: true,
        invoiceNo: true,
        amount: true,
      },
    }),
  ]);
  const who = (c: { clearer: { fullName: string } | null }) =>
    c.clearer ? ` · ${c.clearer.fullName}` : '';
  return [
    ...custodies.map((c) => ({
      what: `${custodyKind(c)} ${c.custodyNo} (${money(c.amount, c.currency)}${who(c)})`,
      status: c.approvalStatus,
      at: c.createdAt,
    })),
    ...settlements.map((s) => ({
      what: `تصفية ${s.settlementNo}${s.clearer ? ` (${s.clearer.fullName})` : ''}`,
      status: s.approvalStatus,
      at: s.createdAt,
    })),
    ...cards.map((c) => ({
      what: `إيصال فيزا ${c.reference ?? `#${c.id}`} (${money(c.amount)}${who(c)})`,
      status: c.approvalStatus,
      at: c.createdAt,
    })),
    ...copies.map((c) => ({
      what: `نسخة سماح ${c.reference ?? `#${c.id}`} (${money(c.amount)}${who(c)})`,
      status: c.approvalStatus,
      at: c.createdAt,
    })),
    ...claims.map((c) => ({
      what: `فاتورة مورد نقل ${c.invoiceNo} (${money(c.amount)})`,
      status: c.approvalStatus,
      at: c.createdAt,
    })),
  ].map((r) => ({ ...r, review: r.status === 'PENDING' }));
}

/** (ب) The custodies asked for from the shipment and not paid nor turned down yet. */
export async function openCustodyRequests(db: Db, shipmentId: number) {
  return db.custodyRequest.findMany({
    where: { shipmentId, status: { in: ['PENDING', 'APPROVED'] } },
    select: {
      id: true,
      status: true,
      amount: true,
      approvedAmount: true,
      createdAt: true,
      clearer: { select: { fullName: true } },
      requestedBy: {
        select: { email: true, employee: { select: { fullName: true } } },
      },
    },
    orderBy: { id: 'asc' },
  });
}

/** (ج) A sea import's Nafeza work not finished: open holds, papers not uploaded. */
export async function nafezaOpen(db: Db, shipmentId: number) {
  const s = await db.shipment.findUniqueOrThrow({
    where: { id: shipmentId },
    select: {
      direction: true,
      mode: true,
      nafeza: true,
      client: { select: { specialCase: true } },
      holds: {
        where: { resolvedAt: null },
        select: {
          openedAt: true,
          expectedOn: true,
          type: { select: { name: true } },
        },
      },
    },
  });
  if (!isSeaImport(s)) return { holds: [], docs: [] };
  const docs = (asNafeza(s.nafeza).docs ?? []).filter((d) => !d.uploaded);
  const names = new Map(
    (
      await db.nafezaListItem.findMany({
        where: { id: { in: docs.map((d) => d.itemId) } },
        select: { id: true, name: true },
      })
    ).map((i) => [i.id, i.name]),
  );
  const today = new Date(new Date().toISOString().slice(0, 10)).getTime();
  return {
    holds: s.holds.map((h) => ({
      name: h.type.name,
      since: h.openedAt,
      overdue: !!h.expectedOn && h.expectedOn.getTime() < today,
    })),
    docs: docs.map((d) => names.get(d.itemId) ?? '—'),
  };
}

/** Everyone in a role, by its name (the SCAN team's papers). */
async function usersInRole(db: Db, name: string) {
  const role = { name };
  return (
    await db.user.findMany({
      where: {
        deletedAt: null,
        isActive: true,
        OR: [{ role }, { extraRoles: { some: { role } } }],
      },
      select: { id: true },
    })
  ).map((u) => u.id);
}

/**
 * «مراجعة قبل الإصدار»: everything that stops a shipment's invoices or asks for a
 * confirmation, each with the people who can solve it; and what passed.
 */
export async function precheck(
  db: Db,
  audit: AuditService,
  shipmentId: number,
  account: { noSettlement: boolean },
): Promise<Precheck> {
  const s = await db.shipment.findUniqueOrThrow({
    where: { id: shipmentId },
    select: {
      id: true,
      direction: true,
      mode: true,
      loadType: true,
      currentStage: true,
      certificateNo: true,
      client: { select: { specialCase: true } },
      operationEmployee: {
        select: {
          users: {
            where: { deletedAt: null, isActive: true },
            select: { id: true },
          },
        },
      },
    },
  });
  const ops = s.operationEmployee.users.map((u) => u.id);
  const special = s.client.specialCase;
  const sea = isSeaImport(s);
  const problems: CheckProblem[] = [];
  const passed: string[] = [];
  const shipmentLink = `/shipments/${shipmentId}`;
  const accountLink = `/shipment-accounts/${shipmentId}`;
  const settlers = () => usersWithPermission(db, 'finance.custody.settle');

  // an export's packages, containers (sea) or weight and MAWB (air)
  const containers = await deliveryMissing(db, s);
  if (containers.length)
    problems.push({
      key: 'CONTAINERS',
      level: 'BLOCK',
      title: 'بيانات الشحنة ناقصة',
      lines: [{ text: containers.join('، '), owners: ops }],
      ownerLabel: 'موظف تشغيل الشحنة',
      link: shipmentLink,
    });
  else passed.push('بيانات الشحنة مكتملة');

  // custodies not settled yet
  const open = await db.custody.findMany({
    where: { shipmentId, status: 'OPEN', cancelledAt: null },
    select: {
      custodyNo: true,
      amount: true,
      currency: true,
      createdAt: true,
      clearer: { select: { fullName: true } },
    },
  });
  if (open.length) {
    const owners = await settlers();
    problems.push({
      key: 'CUSTODY_OPEN',
      level: 'BLOCK',
      title: 'عهد لم تُصفَّ بعد',
      lines: open.map((c) => ({
        text: `عهدة ${c.custodyNo} (${money(c.amount, c.currency)}${c.clearer ? ` · ${c.clearer.fullName}` : ''}) مفتوحة ${daysAgo(c.createdAt)}`,
        owners,
      })),
      ownerLabel: 'من يسجّل التصفيات',
      link: accountLink,
    });
  } else passed.push('لا عهد مفتوحة');

  // the clearer's settlement
  const settlement = await db.clearerSettlement.findUnique({
    where: { shipmentId },
    select: { status: true, settlementNo: true },
  });
  if (settlement?.status === 'DRAFT')
    problems.push({
      key: 'SETTLEMENT',
      level: 'BLOCK',
      title: 'تصفية المستخلص مسودة',
      lines: [
        {
          text: `التصفية ${settlement.settlementNo} بانتظار المراجعة والحفظ`,
          owners: await settlers(),
        },
      ],
      ownerLabel: 'من يسجّل التصفيات',
      link: accountLink,
    });
  else if (!settlement && !special && !account.noSettlement)
    problems.push({
      key: 'SETTLEMENT',
      level: 'BLOCK',
      title: 'لم تُصفَّ الشحنة',
      lines: [
        {
          text: 'لا توجد تصفية للمستخلص على الشحنة. صفّها، أو حدّد «بدون تصفية» إذا لم تكن عليها مصاريف مستخلص',
          owners: await settlers(),
        },
      ],
      ownerLabel: 'من يسجّل التصفيات',
      link: accountLink,
      confirm: 'noSettlement',
    });
  else passed.push(special ? 'بدون تصفية (حالة خاصة)' : 'التصفية محفوظة');

  // the original receipts
  const awaited = await new PendingReceiptsService(
    db as PrismaService,
    audit,
  ).rows(db, { shipmentId });
  if (awaited.length)
    problems.push({
      key: 'RECEIPTS',
      level: 'BLOCK',
      title: 'إيصالات أصلية لم تُستلم',
      lines: awaited.map((r) => ({
        text: `${r.what}${r.receiptNo ? ` (${r.receiptNo})` : ' (بدون رقم بعد)'}: الإيصال الأصلي لم يُسلَّم بعد`,
        owners: [r.recordedById],
      })),
      ownerLabel: 'من سجّل الحركة',
      link: '/pending?tab=receipts',
      confirm: 'confirmPendingReceipts',
      ceoOnly: true,
    });
  else passed.push('الإيصالات الأصلية مستلمة');

  // rejected operations
  const rejected = await rejectedRows(db, shipmentId);
  if (rejected.length)
    problems.push({
      key: 'REJECTED',
      level: 'BLOCK',
      title: 'معاملات مرفوضة تحتاج تصحيحاً أو إلغاءً',
      lines: rejected.map((r) => ({
        text: `${r.ref} مرفوضة`,
        owners: [r.by],
      })),
      ownerLabel: 'من سجّلها',
      link: '/approvals?status=REJECTED',
    });
  else passed.push('لا معاملات مرفوضة');

  // (أ) operations not approved yet
  const waiting = await waitingApproval(db, shipmentId);
  if (waiting.length) {
    const [reviewers, approvers] = await Promise.all([
      usersWithPermission(db, 'finance.review'),
      usersWithPermission(db, 'finance.approve'),
    ]);
    problems.push({
      key: 'WAITING_APPROVAL',
      level: 'BLOCK',
      title: 'معاملات بانتظار المراجعة أو الاعتماد',
      lines: waiting.map((w) => ({
        text: `${w.what}: بانتظار ${w.review ? 'مراجعة المراجع العام' : 'اعتماد مدير الحسابات'} ${daysAgo(w.at)}`,
        owners: w.review ? reviewers : approvers,
      })),
      ownerLabel: [
        waiting.some((w) => w.review) ? 'المراجع العام' : '',
        waiting.some((w) => !w.review) ? 'مدير الحسابات' : '',
      ]
        .filter(Boolean)
        .join(' · '),
      link: '/approvals',
    });
  } else passed.push('كل المعاملات معتمدة');

  // required papers
  const missing = await missingDocuments(db, shipmentId);
  if (missing.length) {
    const scan = await usersInRole(db, SCAN_ROLE);
    problems.push({
      key: 'DOCUMENTS',
      level: 'BLOCK',
      title: 'مستندات إجبارية ناقصة',
      lines: [
        {
          text: `غير مرفوعة على الشحنة: ${missing.map((m) => m.name).join('، ')}`,
          owners: scan,
        },
      ],
      ownerLabel: 'فريق SCAN',
      link: `${shipmentLink}?tab=documents`,
    });
  } else passed.push('المستندات الإجبارية مرفوعة');

  // (ب) custody requests not paid yet
  const requests = await openCustodyRequests(db, shipmentId);
  if (requests.length) {
    const [reviewers, payers] = await Promise.all([
      usersWithPermission(db, 'finance.review'),
      Promise.all([
        usersWithPermission(db, 'finance.custody.manage'),
        usersWithPermission(db, 'finance.bank.record'),
      ]).then(([a, b]) => [...new Set([...a, ...b])]),
    ]);
    problems.push({
      key: 'CUSTODY_REQUESTS',
      level: 'WARN',
      title: 'طلبات عهدة مفتوحة',
      lines: requests.map((r) => ({
        text: `طلب عهدة ${money(r.approvedAmount ?? r.amount)}${r.clearer ? ` للمستخلص ${r.clearer.fullName}` : ''} من ${r.requestedBy.employee?.fullName ?? r.requestedBy.email}: ${r.status === 'PENDING' ? 'بانتظار المراجع العام' : 'معتمد وبانتظار الصرف'} ${daysAgo(r.createdAt)}. لو صُرف بعد الفواتير يحتاج فاتورة إضافية`,
        owners: r.status === 'PENDING' ? reviewers : payers,
      })),
      ownerLabel: [
        requests.some((r) => r.status === 'PENDING') ? 'المراجع العام' : '',
        requests.some((r) => r.status === 'APPROVED') ? 'من يصرف العهد' : '',
      ]
        .filter(Boolean)
        .join(' · '),
      link: '/pending?tab=requests',
      confirm: 'confirmOpenRequests',
    });
  } else passed.push('لا طلبات عهدة مفتوحة');

  // (ج) Nafeza
  const nafezaTeam = sea
    ? await usersWithPermission(db, 'shipments.nafeza')
    : [];
  if (sea) {
    const n = await nafezaOpen(db, shipmentId);
    if (n.holds.length || n.docs.length)
      problems.push({
        key: 'NAFEZA',
        level: 'WARN',
        title: 'النافذة لم تكتمل',
        lines: [
          ...n.holds.map((h) => ({
            text: `عائق مفتوح: «${h.name}» ${daysAgo(h.since)}${h.overdue ? ' (الموعد المتوقع فات)' : ''}`,
            owners: nafezaTeam,
          })),
          ...(n.docs.length
            ? [
                {
                  text: `مستندات تشغيل الشهادة لم تُرفع: ${n.docs.join('، ')}`,
                  owners: nafezaTeam,
                },
              ]
            : []),
        ],
        ownerLabel: 'فريق النافذة',
        link: `${shipmentLink}?tab=customs`,
        confirm: 'confirmNafeza',
      });
    else passed.push('النافذة مكتملة');
  }

  // the certificate number (the STATEMENT's number)
  if (!s.certificateNo)
    problems.push({
      key: 'CERTIFICATE',
      level: 'WARN',
      title: 'رقم الشهادة غير مسجّل',
      lines: [
        {
          text: 'سيأخذ الـ STATEMENT رقم الملف بدلاً من رقم الشهادة',
          owners: sea ? nafezaTeam : ops,
        },
      ],
      ownerLabel: sea ? 'فريق النافذة' : 'موظف تشغيل الشحنة',
      link: `${shipmentLink}?tab=customs`,
      confirm: 'confirmNoCertificate',
    });
  else passed.push('رقم الشهادة مسجّل');

  // the last stage
  const kind = shipmentKind(s.direction, s.mode);
  if (s.currentStage !== finalStage(kind))
    problems.push({
      key: 'STAGE',
      level: 'WARN',
      title: 'الشحنة لم تصل إلى المرحلة الأخيرة',
      lines: [
        {
          text: `ما زالت في مرحلة «${stageLabel(kind, s.currentStage)}» ولم تصل إلى «${stageLabel(kind, finalStage(kind))}»`,
          owners: ops,
        },
      ],
      ownerLabel: 'موظف تشغيل الشحنة',
      link: shipmentLink,
      confirm: 'confirmEarlyStage',
    });
  else passed.push('الشحنة في المرحلة الأخيرة');

  return { problems, passed };
}

/** Who a problem tells, by name; and when it was last told. */
export async function describe(db: Db, shipmentId: number, p: Precheck) {
  const ids = [
    ...new Set(p.problems.flatMap((x) => x.lines.flatMap((l) => l.owners))),
  ];
  const people = await db.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, email: true, employee: { select: { fullName: true } } },
  });
  const name = new Map(
    people.map((u) => [u.id, u.employee?.fullName ?? u.email]),
  );
  const told = await db.inboxItem.groupBy({
    by: ['dedupeKey'],
    where: { dedupeKey: { startsWith: `INVOICE_CHECK:${shipmentId}:` } },
    _max: { createdAt: true },
  });
  const lastTold = (key: string) =>
    told
      .filter((t) =>
        t.dedupeKey.startsWith(`INVOICE_CHECK:${shipmentId}:${key}:`),
      )
      .map((t) => t._max.createdAt!)
      .sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
  return {
    passed: p.passed,
    problems: p.problems.map((x) => ({
      key: x.key,
      level: x.level,
      title: x.title,
      lines: x.lines.map((l) => l.text),
      ownerLabel: x.ownerLabel,
      owners: [...new Set(x.lines.flatMap((l) => l.owners))].map((id) => ({
        id,
        name: name.get(id) ?? '—',
      })),
      link: x.link,
      confirm: x.confirm ?? null,
      ceoOnly: !!x.ceoOnly,
      notifiedAt: lastTold(x.key),
    })),
  };
}

/**
 * «نبّه»: each one who can solve a problem is told what is theirs, clearly, with the
 * link to it; at most once an hour for the same problem.
 */
export async function notifyOwners(
  db: Db,
  p: Precheck,
  keys: string[] | undefined,
  ctx: {
    shipmentId: number;
    fileNo: string;
    actorId: number;
    actorName: string;
  },
) {
  const hour = new Date().toISOString().slice(0, 13);
  let told = 0;
  for (const x of p.problems) {
    if (keys && !keys.includes(x.key)) continue;
    const owners = [...new Set(x.lines.flatMap((l) => l.owners))].filter(
      (u) => u !== ctx.actorId,
    );
    for (const userId of owners) {
      const mine = x.lines.filter((l) => l.owners.includes(userId));
      await alertUsers(db, [userId], {
        kind: 'INVOICE_CHECK',
        key: `INVOICE_CHECK:${ctx.shipmentId}:${x.key}:${hour}`,
        title: `مطلوب منك لإصدار فواتير ${ctx.fileNo}`,
        body: `${x.title}: ${mine.map((l) => l.text).join(' · ')}. ${ctx.actorName} ينتظر حلّها لإصدار فواتير العميل.`,
        link: x.link,
        shipmentId: ctx.shipmentId,
      });
      told++;
    }
  }
  return told;
}
