import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { financeKeys, type Approval, type BankPaid, type BankPaymentMethod, type Currency, type DateRange, type Direction } from './api';

export type PartyKind = 'SISTER_COMPANY' | 'OWNER';
export type PartyMovementKind = 'FUNDING' | 'PAYMENT' | 'SHARED_DEBT';

export const PARTY_KINDS: Record<PartyKind, string> = {
  SISTER_COMPANY: 'شركة شقيقة',
  OWNER: 'مالك',
};

export const PARTY_MOVEMENT_KINDS: Record<PartyMovementKind, { label: string; hint: string }> = {
  FUNDING: { label: 'تغذية', hint: 'أموال واردة من الجهة إلى خزنة أو بنك لدينا' },
  PAYMENT: { label: 'صرف', hint: 'أموال مدفوعة منّا للجهة' },
  SHARED_DEBT: { label: 'سداد مديونيات مشتركة', hint: 'مديونية دُفعت عن الجهة، وليست مصروفاً على الشركة' },
};

/** Positive: the party owes us (مدين). Negative: we owe the party (دائن). */
export interface PartyBalance {
  currency: Currency;
  balance: string;
  in: string;
  out: string;
}

export interface Party {
  id: number;
  name: string;
  kind: PartyKind;
  notes: string | null;
  isActive: boolean;
  balances: PartyBalance[];
  personalAccounts: { id: number; name: string; bankName: string | null; currency: Currency }[];
  /** a sister company's own cash boxes (one per currency) */
  boxes: { id: number; currency: Currency; balance: string }[];
  _count: { movements: number };
}

interface AccountRef {
  id: number;
  name: string;
  type: 'CASH' | 'BANK' | 'CARD';
  currency: Currency;
  ownership: 'COMPANY' | 'PERSONAL';
}

export interface PartyMovement extends Approval, BankPaid {
  id: number;
  party: { id: number; name: string; kind: PartyKind };
  account: AccountRef;
  currency: Currency;
  kind: PartyMovementKind;
  direction: Direction;
  amount: string;
  movementDate: string;
  payee: string | null;
  reference: string | null;
  notes: string | null;
  /** with a sister company: its box on the other side */
  box?: { id: number; currency: Currency } | null;
}

export interface StatementLine extends Omit<PartyMovement, 'party' | 'kind'> {
  /** INTEREST: a bank's interest sent to an owner, shown only (not on his balance) */
  kind: PartyMovementKind | 'INTEREST';
  source?: 'PARTY' | 'OTHER';
  balance: string;
}

/** A statement line's kind, the bank interest sent to an owner included. */
export const lineKind = (l: Pick<StatementLine, 'kind'>) => (l.kind === 'INTEREST' ? 'عائد دائن (لا يؤثر على الرصيد)' : PARTY_MOVEMENT_KINDS[l.kind].label);

export interface PartyStatement {
  party: Omit<Party, 'balances' | 'personalAccounts' | '_count'>;
  opening: PartyBalance[];
  lines: StatementLine[];
  closing: PartyBalance[];
}

export interface PartyMovementInput {
  partyId: number;
  accountId: number;
  kind: PartyMovementKind;
  amount: number;
  movementDate?: string;
  payee?: string;
  /** PAYMENT: the party's own bank account */
  beneficiaryId?: number;
  /** PAYMENT to an owner: his personal account */
  personalAccountId?: number;
  reference?: string;
  notes?: string;
  paymentMethod?: BankPaymentMethod;
  bankCharges?: number;
  /** FUNDING / PAYMENT with a sister company: its box on the other side */
  boxId?: number;
}

export const partyKeys = {
  all: [...financeKeys.all, 'parties'] as const,
  options: [...financeKeys.all, 'parties', 'options'] as const,
  statement: (id: number, q: DateRange) => [...financeKeys.all, 'parties', id, q] as const,
};

export const useParties = () => useQuery({ queryKey: partyKeys.all, queryFn: () => api.get<Party[]>('/finance/parties') });

export const usePartyOptions = (enabled = true) =>
  useQuery({
    queryKey: partyKeys.options,
    queryFn: () => api.get<{ id: number; name: string; kind: PartyKind }[]>('/finance/parties/options'),
    enabled,
  });

export const usePartyStatement = (id: number | null, q: DateRange) =>
  useQuery({
    queryKey: partyKeys.statement(id ?? 0, q),
    queryFn: () => api.get<PartyStatement>(`/finance/parties/${id}/statement`, { ...q }),
    enabled: !!id,
  });

export const partiesApi = {
  create: (input: { name: string; kind: PartyKind; notes?: string }) => api.post<Party>('/finance/parties', input),
  update: (id: number, input: { name?: string; notes?: string | null; isActive?: boolean }) =>
    api.patch<Party>(`/finance/parties/${id}`, input),
  createMovement: (input: PartyMovementInput) => api.post<PartyMovement>('/finance/party-movements', input),
  updateMovement: (
    id: number,
    input: {
      version: number;
      partyId?: number;
      accountId?: number;
      amount?: number;
      movementDate?: string;
      payee?: string;
      reference?: string | null;
      notes?: string | null;
      paymentMethod?: BankPaymentMethod;
      bankCharges?: number;
      boxId?: number | null;
    },
  ) => api.patch<PartyMovement>(`/finance/party-movements/${id}`, input),
  createBox: (partyId: number, input: { currency: Currency; openingBalance?: number }) => api.post<PartyBox>(`/finance/parties/${partyId}/boxes`, input),
  updateBox: (id: number, input: { openingBalance: number }) => api.patch<PartyBox>(`/finance/party-boxes/${id}`, input),
  createBoxEntry: (input: { boxId: number; direction: Direction; amount: number; entryDate?: string; description: string; notes?: string }) =>
    api.post<PartyBoxEntry>('/finance/party-box-entries', input),
  updateBoxEntry: (id: number, input: { version: number; boxId?: number; direction?: Direction; amount?: number; entryDate?: string; description?: string; notes?: string | null }) =>
    api.patch<PartyBoxEntry>(`/finance/party-box-entries/${id}`, input),
};

/** A sister company's own cash box: its money, apart from ours. */
export interface PartyBox {
  id: number;
  partyId: number;
  currency: Currency;
  openingBalance: string;
  balance: string;
  _count?: { lines: number };
}

/** Money in or out of a sister company's box alone (approved like ours). */
export interface PartyBoxEntry extends Approval {
  id: number;
  boxId: number;
  direction: Direction;
  amount: string;
  entryDate: string;
  description: string;
  notes: string | null;
  box: { id: number; currency: Currency; party: { id: number; name: string; kind: PartyKind } };
}

export interface BoxLine {
  id: string;
  date: string;
  direction: Direction;
  amount: string;
  balance: string;
  reversal: boolean;
  entry: { id: number; description: string; notes: string | null; approvalStatus: string } | null;
  partyMovement: {
    id: number;
    kind: PartyMovementKind;
    reference: string | null;
    notes: string | null;
    approvalStatus: string;
    account: { id: number; name: string };
  } | null;
  createdBy: { id: number; email: string; name?: string };
}

export interface BoxStatement {
  box: { id: number; currency: Currency; balance: string; openingBalance: string; name: string; party: { id: number; name: string; kind: PartyKind } };
  opening: string;
  in: string;
  out: string;
  closing: string;
  lines: BoxLine[];
}

export const BOX_CURRENCY: Record<Currency, string> = { EGP: 'الجنيه', USD: 'الدولار' };

/** A box line in words: an entry's own words, or the money moved with us. */
export const boxLineWords = (l: BoxLine) =>
  l.entry
    ? l.entry.description
    : l.partyMovement
      ? `${l.direction === 'IN' ? 'تحويل من هامر' : 'تحويل لهامر'} · ${l.partyMovement.account.name}`
      : '';

export const usePartyBoxes = (partyId: number | null) =>
  useQuery({
    queryKey: [...partyKeys.all, 'boxes', partyId ?? 0],
    queryFn: () => api.get<PartyBox[]>(`/finance/parties/${partyId}/boxes`),
    enabled: !!partyId,
  });

export const useBoxStatement = (id: number | null, q: DateRange) =>
  useQuery({
    queryKey: [...partyKeys.all, 'box', id ?? 0, q],
    queryFn: () => api.get<BoxStatement>(`/finance/party-boxes/${id}/lines`, { ...q }),
    enabled: !!id,
  });

/** "دائن / مدين" for a balance: positive = they owe us. */
export function balanceSide(balance: string | number): { label: string; tone: 'danger' | 'success' | 'muted' } {
  const n = Number(balance);
  if (n > 0) return { label: 'مدين (عليه)', tone: 'danger' };
  if (n < 0) return { label: 'دائن (له)', tone: 'success' };
  return { label: 'متصفّي', tone: 'muted' };
}
