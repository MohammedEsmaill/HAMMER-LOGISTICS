import { ShipmentStage } from '@prisma/client';
import { STAGE_LABELS } from '../shipments/stages';

/** One attachment on the Nafeza site: not uploaded yet, sound, or with a problem. */
export type AttachmentState = 'MISSING' | 'OK' | 'PROBLEM';
/** One checklist item: still wanted, done, or not wanted on this shipment. */
export type CheckState = 'PENDING' | 'DONE' | 'NA';

export interface Stamp {
  at: string;
  by: number;
  byName: string;
}
export interface NafezaAttachment extends Stamp {
  itemId: number;
  state: AttachmentState;
  reason?: string | null;
}
export interface NafezaCheck extends Stamp {
  itemId: number;
  state: CheckState;
}
export interface NafezaBank extends Stamp {
  bankName: string;
  ref?: string | null;
  date?: string | null;
}

/** The shipment's `nafeza` column. */
export interface NafezaData {
  attachments?: NafezaAttachment[];
  checks?: NafezaCheck[];
  manifest?: Stamp | null;
  freight?: Stamp | null;
  bank?: NafezaBank | null;
  /** when the attachments last changed between none / not right / all sound */
  attachmentsSince?: string;
  updatedAt?: string;
  updatedBy?: number;
  updatedByName?: string;
}

export const asNafeza = (value: unknown): NafezaData =>
  value && typeof value === 'object' ? value : {};

/** The six steps of a sea import's Nafeza work. */
export type NafezaStep =
  'REGISTERED' | 'ACID' | 'ATTACHMENTS' | 'DO' | 'WORKING' | 'APPROVED';

/** What the board filters on: one key per state a shipment can be in. */
export type NafezaStatus =
  | 'NO_ACID'
  | 'NO_ATTACHMENTS'
  | 'BAD_ATTACHMENTS'
  | 'AWAITING_DO'
  | 'AWAITING_CERTIFICATE'
  | 'SUBMITTED'
  | 'EXAMINATION'
  | 'VALUATION'
  | 'APPROVAL_PENDING'
  | 'APPROVED';

export const NAFEZA_STATUS_LABELS: Record<NafezaStatus, string> = {
  NO_ACID: 'بدون ACID',
  NO_ATTACHMENTS: 'تم إصدار ACID — بدون مرفقات',
  BAD_ATTACHMENTS: 'انتظار رفع المرفقات الصحيحة',
  AWAITING_DO: 'انتظار سحب الإذن',
  AWAITING_CERTIFICATE: 'انتظار تقديم الشهادة',
  SUBMITTED: 'تم تقديم الشهادة',
  EXAMINATION: STAGE_LABELS.EXAMINATION,
  VALUATION: STAGE_LABELS.VALUATION,
  APPROVAL_PENDING: STAGE_LABELS.APPROVAL_PENDING,
  APPROVED: 'معتمدة',
};

/** Which step each status stands on (the board's tabs group by it). */
export const STATUS_STEP: Record<NafezaStatus, NafezaStep> = {
  NO_ACID: 'ACID',
  NO_ATTACHMENTS: 'ATTACHMENTS',
  BAD_ATTACHMENTS: 'ATTACHMENTS',
  AWAITING_DO: 'DO',
  AWAITING_CERTIFICATE: 'WORKING',
  SUBMITTED: 'WORKING',
  EXAMINATION: 'WORKING',
  VALUATION: 'WORKING',
  APPROVAL_PENDING: 'WORKING',
  APPROVED: 'APPROVED',
};

const APPROVED_STAGES: ReadonlySet<ShipmentStage> = new Set([
  'APPROVED',
  'DUTIES_PAID',
  'RELEASE_DELIVERED',
  'CLEARED',
]);
const DO_STAGES: ReadonlySet<ShipmentStage> = new Set([
  'DO_COLLECTED',
  'SUBMITTED',
  'EXAMINATION',
  'INSPECTION',
  'VALUATION',
  'APPROVAL_PENDING',
  ...APPROVED_STAGES,
]);

export interface StateInput {
  createdAt: Date;
  referenceNumber: string | null;
  currentStage: ShipmentStage;
  deliveryOrderDate: Date | null;
  certificateNo: string | null;
  certificateDate: Date | null;
  examinationDate: Date | null;
  inspectionDate: Date | null;
  noInspection: boolean;
  approvalDate: Date | null;
  stageHistory: unknown;
  nafeza: unknown;
}

export interface WorkingDetail {
  key: 'CERTIFICATE' | 'EXAMINATION' | 'INSPECTION' | 'VALUATION' | 'APPROVAL';
  label: string;
  state: 'DONE' | 'NOW' | 'TODO' | 'NONE';
  date: Date | null;
}

export interface NafezaState {
  status: NafezaStatus;
  label: string;
  step: NafezaStep;
  /** a problem to fix (red): no attachments, or some not right */
  problem: boolean;
  /** since when it has been in this status */
  since: Date;
  attachments: 'NONE' | 'BAD' | 'OK';
  approved: boolean;
  detail: WorkingDetail[];
}

const day = (d: Date) => new Date(d.toISOString().slice(0, 10));

/** The last time the shipment moved into one of these stages (its history), if any. */
function enteredAt(history: unknown, stages: ShipmentStage[]): Date | null {
  if (!Array.isArray(history)) return null;
  for (let i = history.length - 1; i >= 0; i--) {
    const h = history[i] as { to?: string; at?: string };
    if (h?.to && stages.includes(h.to as ShipmentStage) && h.at)
      return new Date(h.at);
  }
  return null;
}

export function attachmentsOf(data: NafezaData): 'NONE' | 'BAD' | 'OK' {
  const list = data.attachments ?? [];
  if (!list.length || list.every((a) => a.state === 'MISSING')) return 'NONE';
  return list.every((a) => a.state === 'OK') ? 'OK' : 'BAD';
}

/**
 * Where a sea import stands for the Nafeza team, from what is recorded: the ACID, the
 * attachments ticked on the Nafeza site, the delivery order, the customs stages and the
 * approval date. Nothing is chosen by hand, so it cannot disagree with the dates.
 */
export function nafezaState(s: StateInput): NafezaState {
  const data = asNafeza(s.nafeza);
  const attachments = attachmentsOf(data);
  const approved = !!s.approvalDate || APPROVED_STAGES.has(s.currentStage);
  const doDone = !!s.deliveryOrderDate || DO_STAGES.has(s.currentStage);
  const since = data.attachmentsSince
    ? new Date(data.attachmentsSince)
    : s.createdAt;

  const stage = s.currentStage;
  const detail: WorkingDetail[] = [
    {
      key: 'CERTIFICATE',
      label: 'تقديم الشهادة',
      state: s.certificateNo ? 'DONE' : doDone && !approved ? 'NOW' : 'TODO',
      date: s.certificateDate,
    },
    {
      key: 'EXAMINATION',
      label: 'الكشف',
      state: s.examinationDate
        ? 'DONE'
        : stage === 'EXAMINATION'
          ? 'NOW'
          : 'TODO',
      date: s.examinationDate,
    },
    {
      key: 'INSPECTION',
      label: 'المعاينة',
      state: s.noInspection ? 'NONE' : s.inspectionDate ? 'DONE' : 'TODO',
      date: s.inspectionDate,
    },
    {
      key: 'VALUATION',
      label: 'التثمين',
      state:
        stage === 'VALUATION'
          ? 'NOW'
          : stage === 'APPROVAL_PENDING' || approved
            ? 'DONE'
            : 'TODO',
      date: null,
    },
    {
      key: 'APPROVAL',
      label: 'الاعتماد',
      state: approved ? 'DONE' : stage === 'APPROVAL_PENDING' ? 'NOW' : 'TODO',
      date: s.approvalDate,
    },
  ];

  const make = (status: NafezaStatus, at: Date | null, problem = false) => ({
    status,
    label: NAFEZA_STATUS_LABELS[status],
    step: STATUS_STEP[status],
    problem,
    since: at ?? since,
    attachments,
    approved,
    detail,
  });

  if (approved)
    return make(
      'APPROVED',
      s.approvalDate ?? enteredAt(s.stageHistory, [...APPROVED_STAGES]),
    );
  if (!s.referenceNumber) return make('NO_ACID', s.createdAt, true);
  if (attachments === 'NONE') return make('NO_ATTACHMENTS', since, true);
  if (attachments === 'BAD') return make('BAD_ATTACHMENTS', since, true);
  if (!doDone) return make('AWAITING_DO', since);
  const worked =
    stage === 'EXAMINATION' ||
    stage === 'VALUATION' ||
    stage === 'APPROVAL_PENDING' ||
    stage === 'SUBMITTED'
      ? stage
      : s.certificateNo
        ? 'SUBMITTED'
        : 'AWAITING_CERTIFICATE';
  const at =
    worked === 'AWAITING_CERTIFICATE'
      ? (s.deliveryOrderDate ?? enteredAt(s.stageHistory, ['DO_COLLECTED']))
      : worked === 'SUBMITTED'
        ? (s.certificateDate ?? enteredAt(s.stageHistory, ['DO_COLLECTED']))
        : enteredAt(s.stageHistory, [worked]);
  return make(worked, at ? day(at) : null);
}

/** Whole days from a moment to today (Cairo days are close enough for "since"). */
export const daysSince = (from: Date, now = new Date()) =>
  Math.max(
    0,
    Math.floor((day(now).getTime() - day(from).getTime()) / 86_400_000),
  );
