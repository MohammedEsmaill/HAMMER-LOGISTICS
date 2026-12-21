import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { financeKeys } from './api';

export type Regime = 'FINAL' | 'TEMPORARY';

export const REGIMES: Record<Regime, string> = { TEMPORARY: 'سماح مؤقت', FINAL: 'نهائي' };

/** أتعاب المستخلص for sea imports through Alexandria / El Dekheila, by customs regime. */
export interface FeeRate {
  regime: Regime;
  firstContainer: string;
  extraContainer: string;
}

/** A fixed-price item a clearer's custody is settled with (once per shipment). */
/** إيصالات تصفية المستخلص (a receipt number at settling) or العروض الرقابية الجمركية (none). */
export type SettlementItemKind = 'RECEIPT' | 'OFFER';

export interface SettlementItem {
  id: number;
  name: string;
  kind: SettlementItemKind;
  price: string;
  perContainer: boolean;
  isActive: boolean;
  sortOrder: number;
}

export const pricesKey = [...financeKeys.all, 'prices'] as const;

export const usePrices = (enabled = true) =>
  useQuery({
    queryKey: pricesKey,
    queryFn: () => api.get<{ feeRates: FeeRate[]; items: SettlementItem[] }>('/finance/prices'),
    staleTime: 5 * 60_000,
    enabled,
  });

/** A factory's own price for each settlement item, beside the default. */
export interface FactoryPrices {
  factory: { id: number; name: string; client: { id: number; name: string } };
  items: { id: number; name: string; perContainer: boolean; isActive: boolean; defaultPrice: string; price: string }[];
}

export const useFactoryPrices = (factoryId: number | null) =>
  useQuery({
    queryKey: [...pricesKey, 'factory', factoryId],
    queryFn: () => api.get<FactoryPrices>(`/finance/prices/factories/${factoryId}`),
    enabled: !!factoryId,
  });

export const pricesApi = {
  updateFactoryPrices: (factoryId: number, prices: { settlementItemId: number; price: number }[]) =>
    api.patch<FactoryPrices>(`/finance/prices/factories/${factoryId}`, { prices }),
  updateFeeRate: (regime: Regime, body: { firstContainer: number; extraContainer: number }) =>
    api.patch<FeeRate>(`/finance/prices/fee-rates/${regime}`, body),
  createItem: (body: { name: string; price: number; perContainer: boolean; kind: SettlementItemKind }) => api.post<SettlementItem>('/finance/prices/items', body),
  updateItem: (id: number, body: Partial<{ name: string; price: number; perContainer: boolean; isActive: boolean }>) =>
    api.patch<SettlementItem>(`/finance/prices/items/${id}`, body),
  removeItem: (id: number) => api.delete(`/finance/prices/items/${id}`),
};
