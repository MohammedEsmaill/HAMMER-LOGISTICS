import { useQuery } from '@tanstack/react-query';
import { HandCoins } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ComboField } from '@/components/ui/ComboField';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge } from '@/components/ui/misc';
import { Spinner } from '@/components/ui/Spinner';
import { formatDate } from '@/lib/format';
import { CollectionDrawer } from './AccountActionDrawers';
import { accountApi, PAYMENT_STATUS, useClientLedger } from './account-api';
import { financeKeys, money } from './api';
import { useShipmentSearch } from './custody-api';

const METHOD = { CASH: 'نقدي', TRANSFER: 'تحويل بنكي', CHEQUE: 'شيك' } as const;
const VIA = { INVOICE: 'على فواتيرها', SHIPMENT: 'على الشحنة', ACCOUNT: 'من تحصيل على الحساب (الأقدم أولاً)' } as const;

/**
 * «تحصيلات الشحنة»: one shipment's invoices with what each came to (and its changes), what
 * was collected and what is left; and every collection that reached it, with the date and
 * who recorded it. Apart from the client's whole statement.
 */
export function ShipmentCollectionsTab() {
  const { can } = useAuth();
  const [search, setSearch] = useState('');
  const [shipmentId, setShipmentId] = useState<number | ''>('');
  const [collecting, setCollecting] = useState(false);
  const { data: found } = useShipmentSearch(search);
  const { data, isLoading, error } = useQuery({
    queryKey: [...financeKeys.all, 'shipment-collections', shipmentId],
    queryFn: () => accountApi.shipmentCollections(Number(shipmentId)),
    enabled: !!shipmentId,
  });
  const { data: ledger } = useClientLedger(collecting && data ? data.shipment.client.id : null);
  const left = data?.invoices.reduce((t, i) => t + Number(i.remaining ?? 0), 0) ?? 0;
  const pay = data?.shipment.account ? PAYMENT_STATUS[data.shipment.account.paymentStatus] : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-72 flex-1">
          <ComboField
            label="الشحنة"
            placeholder="رقم الملف أو البوليصة أو العميل"
            options={(found?.items ?? []).map((s) => ({ value: s.id, label: `${s.fileNo} · ${s.client.name}` }))}
            value={shipmentId}
            onChange={(v) => setShipmentId(v === '' ? '' : Number(v))}
            onQueryChange={setSearch}
          />
        </div>
        {pay && <Badge tone={pay.tone}>{pay.label}</Badge>}
        {data && can('finance.collections.manage') && left > 0 && (
          <Button icon={<HandCoins className="size-4" />} onClick={() => setCollecting(true)}>
            تحصيل على هذه الشحنة
          </Button>
        )}
      </div>
      {!shipmentId && <p className="py-8 text-center text-muted">اختر شحنة لعرض فواتيرها وسجل تحصيلها.</p>}
      {isLoading && shipmentId !== '' && <Spinner />}
      {error ? <ErrorBox error={error} /> : null}
      {data && (
        <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
          <section className="card space-y-3 p-4">
            <h3 className="font-semibold text-gold">فواتير الشحنة</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-muted">
                  <tr>
                    <th className="px-2 py-2 text-start font-medium">الفاتورة</th>
                    <th className="px-2 py-2 text-start font-medium">القيمة</th>
                    <th className="px-2 py-2 text-start font-medium whitespace-nowrap">خصم / تعديل</th>
                    <th className="px-2 py-2 text-start font-medium">المحصَّل</th>
                    <th className="px-2 py-2 text-start font-medium">المتبقي</th>
                  </tr>
                </thead>
                <tbody>
                  {data.invoices.map((i) => (
                    <tr key={i.id} className="border-t border-line">
                      <td className="px-2 py-2">
                        <span dir="ltr">{i.type === 'PRICE_STATEMENT' ? 'بيان سعر' : `${i.type} ${i.invoiceNo}`}</span>
                        {i.supplement !== null && (
                          <span className="ms-2">
                            <Badge tone="gold">استكمالية</Badge>
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap" dir="ltr">
                        {money(i.issued, i.currency)}
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap" dir="ltr">
                        {Number(i.adjustment) ? money(i.adjustment, i.currency) : '—'}
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap" dir="ltr">
                        {money(i.collected, i.currency)}
                      </td>
                      <td className={`px-2 py-2 whitespace-nowrap font-semibold ${i.remaining === null ? 'text-muted' : Number(i.remaining) > 0 ? 'text-warning' : 'text-success'}`} dir="ltr">
                        {i.remaining === null ? 'بانتظار الاعتماد' : money(i.remaining, i.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-between border-t border-line pt-3 font-bold">
              <span>المتبقي على الشحنة</span>
              <span dir="ltr">{money(left, 'EGP')}</span>
            </div>
          </section>
          <section className="card space-y-3 p-4">
            <h3 className="font-semibold text-gold">سجل التحصيل</h3>
            {!data.collections.length && <p className="text-sm text-muted">لم يُحصَّل على هذه الشحنة شيء بعد.</p>}
            <ol className="space-y-3 border-s-2 border-line ps-4">
              {data.collections.map((c) => (
                <li key={c.id} className="relative text-sm">
                  <span className={`absolute -start-[23px] top-1.5 size-2.5 rounded-full ${c.depositStatus === 'AWAITING' ? 'bg-warning' : 'bg-gold'}`} />
                  <div>
                    <b dir="ltr">{money(c.applied, c.currency)}</b> · {METHOD[c.method]}
                    {c.chequeNo ? ` ${c.chequeNo}` : ''} · {VIA[c.via]}
                    {c.invoices.length > 0 && <span dir="ltr"> ({c.invoices.join('، ')})</span>}
                    {Number(c.amount) !== Number(c.applied) && <span className="text-muted"> · من تحصيل {money(c.amount, c.currency)}</span>}
                  </div>
                  <div className="text-xs text-muted">
                    {formatDate(c.collectionDate)}
                    {c.depositStatus === 'AWAITING' ? ' · بانتظار الإيداع' : c.depositDate && c.depositDate !== c.collectionDate ? ` · أُودِع ${formatDate(c.depositDate)}` : ''} · {c.account} · بواسطة {c.by}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
      <CollectionDrawer
        client={ledger ? { ...ledger.client, accounts: ledger.currencies } : undefined}
        preselectShipmentId={data?.shipment.id}
        collection={null}
        open={collecting && !!ledger}
        onClose={() => setCollecting(false)}
      />
    </div>
  );
}
