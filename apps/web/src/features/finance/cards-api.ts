import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

/** A claim on the bank for a lost card's line: what it paid back, what is left. */
export interface CardClaim {
  id: number;
  date: string;
  reason: string;
  amount: string;
  paidBack: string;
  left: string;
  approvalStatus: string;
  payments: { id: number; amount: string; date: string; account: string }[];
}

/** What a card's bank statement line with no receipt becomes. */
export type UnmatchedKind = 'CARD_CLAIM' | 'CARD_LOSS' | 'CARD_HOLDER';

export const UNMATCHED_KINDS: Record<UnmatchedKind, { label: string; hint: string }> = {
  CARD_CLAIM: { label: 'مطالبة على البنك', hint: 'حركة بعد البلاغ: مبلغ مستحق من البنك حتى يسترده' },
  CARD_HOLDER: { label: 'على حامل الفيزا', hint: 'تُخصم من مستحقات المستخلص، أو سلفة على الموظف تُخصم من مرتبه' },
  CARD_LOSS: { label: 'خسارة على الشركة', hint: 'بقرار المدير: تُقيَّد في «خسائر الفيزا»' },
};

export const cardKeys = { claims: (id: number) => ['finance', 'cards', id, 'claims'] as const };

export const useCardClaims = (id: number | null) =>
  useQuery({ queryKey: cardKeys.claims(id ?? 0), queryFn: () => api.get<CardClaim[]>(`/finance/cards/${id}/claims`), enabled: !!id });

export const cardsApi = {
  reportLost: (id: number, input: { lostAt: string; reportNo: string; lastUse?: string; notes?: string }) => api.post(`/finance/cards/${id}/lost`, input),
  replace: (id: number, input: { toAccountId: number; date?: string }) => api.post(`/finance/cards/${id}/replace`, input),
  unmatched: (id: number, input: { kind: UnmatchedKind; amount: number; date?: string; reason: string }) =>
    api.post<{ sourceType: string; id: number }>(`/finance/cards/${id}/unmatched`, input),
  recover: (claimId: number, input: { accountId: number; amount: number; date?: string }) => api.post(`/finance/cards/claims/${claimId}/recover`, input),
};
