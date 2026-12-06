import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchInput } from '@/components/ui/SearchInput';
import { Badge, Switch } from '@/components/ui/misc';
import { api } from '@/lib/api-client';
import { toastError } from '@/lib/mutations';
import { custodyKeys, useShipmentExpenseTypes } from '../finance/custody-api';
import { matchesText } from '@/lib/search';

/**
 * The shipment items (the receipts' names). An item marked «مش بيتحمّل على العميل»
 * (إكراميات) comes out of the custody like any receipt, stays off the client's statement,
 * and is booked on «إكراميات تخليص». The CEO and the moderator mark it.
 */
export function ShipmentItemsTab() {
  const { can } = useAuth();
  const manage = can('lookups.manage');
  const queryClient = useQueryClient();
  const { data: items = [] } = useShipmentExpenseTypes();
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState<number | null>(null);

  const toggle = async (id: number, notBillable: boolean) => {
    setBusy(id);
    try {
      await api.patch(`/finance/custodies/expense-types/${id}`, { notBillable });
      await queryClient.invalidateQueries({ queryKey: custodyKeys.types });
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
    }
  };

  const shown = items
    .filter((i) => matchesText(i.name, search))
    .sort((a, b) => Number(b.notBillable) - Number(a.notBillable) || a.name.localeCompare(b.name, 'ar'));

  return (
    <div className="space-y-4">
      <div className="max-w-xl">
        <SearchInput value={search} onChange={setSearch} placeholder="بحث باسم البند" />
      </div>
      <div className="card max-w-2xl divide-y divide-line">
        <div className="flex items-center justify-between gap-2 px-4 py-2 text-xs text-muted">
          <span>البند</span>
          <span>لا يُحمَّل على العميل</span>
        </div>
        {shown.length === 0 && <EmptyState compact text="لا توجد بنود" />}
        {shown.map((i) => (
          <div key={i.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
            <span className="flex items-center gap-2">
              {i.name}
              {i.notBillable && <Badge tone="gold">لا يُحمَّل على العميل</Badge>}
            </span>
            <Switch
              label={`${i.name} لا يُحمَّل على العميل`}
              checked={i.notBillable}
              disabled={!manage || busy === i.id}
              onChange={(v) => toggle(i.id, v)}
            />
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">البنود المحددة تُقيَّد على حساب «إكراميات تخليص».</p>
    </div>
  );
}
