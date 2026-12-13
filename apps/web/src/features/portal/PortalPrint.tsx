import { Printer } from 'lucide-react';
import { useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Spinner } from '@/components/ui/Spinner';
import { Statement } from '@/features/finance/ClientStatementPrintPage';
import { InvoiceDocument } from '@/features/finance/InvoiceDocument';
import { useT } from './i18n';
import { usePortalCompany, usePortalInvoice, usePortalStatement } from './portal-api';
import { invoiceNumber } from '@/features/finance/invoice-format';

function Loading() {
  return (
    <div className="grid min-h-screen place-items-center text-gold">
      <Spinner className="size-8" />
    </div>
  );
}

function Bar() {
  const t = useT();
  return (
    <div dir="rtl" className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-surface px-4 py-3 print:hidden">
      <div className="flex-1" />
      <Button icon={<Printer className="size-4" />} onClick={() => window.print()}>
        {t('print')}
      </Button>
    </div>
  );
}

/** One of the client's approved invoices on its own page: print it, or save it as PDF. */
export function PortalInvoicePrint() {
  const id = Number(useParams().id);
  const { data: invoice, error } = usePortalInvoice(Number.isInteger(id) ? id : null);
  const { data: company } = usePortalCompany();
  useEffect(() => {
    const html = document.documentElement;
    const before = html.dir;
    html.dir = 'ltr';
    if (invoice) document.title = `${invoice.type === 'STATEMENT' ? 'STATEMENT' : 'INVOICE'} ${invoiceNumber(invoice)}`;
    return () => {
      html.dir = before;
    };
  }, [invoice]);
  if (error) return <div className="p-6"><ErrorBox error={error} /></div>;
  if (!invoice || !company) return <Loading />;
  return (
    <div className="min-h-screen bg-neutral-300 pb-10 print:bg-white print:pb-0">
      <Bar />
      <div className="py-6 print:py-0">
        <div className="print-sheet mx-auto shadow-2xl" style={{ width: '210mm' }}>
          <InvoiceDocument invoice={invoice} company={company} />
        </div>
      </div>
    </div>
  );
}

/** The client's account statement as it prints (Arabic, as the office issues it). */
export function PortalStatementPrint() {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const { data, error } = usePortalStatement({ from: params.get('from') ?? undefined, to: params.get('to') ?? undefined });
  const { data: company } = usePortalCompany();
  const a = data?.currencies.find((c) => c.currency === params.get('currency')) ?? data?.currencies.find((c) => c.active) ?? data?.currencies[0];
  useEffect(() => {
    const html = document.documentElement;
    const before = html.dir;
    html.dir = 'rtl';
    if (data) document.title = `كشف حساب ${data.client.name}`;
    return () => {
      html.dir = before;
    };
  }, [data]);
  if (error) return <div className="p-6"><ErrorBox error={error} /></div>;
  if (!data || !company || !a) return <Loading />;
  return (
    <div className="report-print min-h-screen bg-neutral-300 pb-10 print:bg-white print:pb-0">
      <Bar />
      <div className="py-6 print:py-0">
        <div className="mx-auto w-fit shadow-2xl print:shadow-none">
          <Statement ledger={data} a={a} company={company} printedBy={user?.name || user?.email || ''} />
        </div>
      </div>
    </div>
  );
}
