import { Printer } from 'lucide-react';
import { Link } from 'react-router';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Spinner } from '@/components/ui/Spinner';
import { amount, day, useLang, useT } from './i18n';
import { usePortalInvoices } from './portal-api';
import { invoiceNumber } from '@/features/finance/invoice-format';

/** «الفواتير»: the client's invoices once through their whole approval, to view or print. */
export default function InvoicesPage() {
  const t = useT();
  const lang = useLang();
  const { data = [], isLoading, error } = usePortalInvoices();
  if (error) return <ErrorBox error={error} />;
  if (isLoading)
    return (
      <div className="grid place-items-center py-16 text-gold">
        <Spinner className="size-7" />
      </div>
    );
  if (!data.length) return <div className="card p-10 text-center text-muted">{t('noInvoices')}</div>;
  const th = 'px-3 py-2.5 text-start text-xs font-semibold text-muted';
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b border-line">
          <tr>
            <th className={th}>{t('invoice')}</th>
            <th className={th}>{t('type')}</th>
            <th className={th}>{t('shipment')}</th>
            <th className={th}>{t('date')}</th>
            <th className={th}>{t('total')}</th>
            <th className={th}>{t('taxSerial')}</th>
            <th className={th} />
          </tr>
        </thead>
        <tbody>
          {data.map((i) => (
            <tr key={i.id} className="border-b border-line/60 last:border-0">
              <td className="px-3 py-2.5 font-bold" dir="ltr">
                {invoiceNumber(i)}
              </td>
              <td className="px-3 py-2.5">
                {i.type === 'PRICE_STATEMENT' ? (lang === 'ar' ? 'بيان سعر' : 'Price statement') : i.type}
                {i.supplement ? ` · ${i.supplement}` : ''}
              </td>
              <td className="px-3 py-2.5" dir="ltr">
                {i.shipment.fileNo}
              </td>
              <td className="px-3 py-2.5">{day(i.invoiceDate)}</td>
              <td className="px-3 py-2.5 whitespace-nowrap" dir="ltr">
                {amount(i.total, i.currency, lang)}
              </td>
              <td className="px-3 py-2.5" dir="ltr">
                {i.taxSerial ?? '—'}
              </td>
              <td className="px-3 py-2.5">
                <Link to={`/print/invoices/${i.id}`} target="_blank" className="inline-flex items-center gap-1 text-gold hover:underline">
                  <Printer className="size-4" /> {t('print')}
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
