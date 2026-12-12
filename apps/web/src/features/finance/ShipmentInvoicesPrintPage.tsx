import { useQueries } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import { useEffect } from 'react';
import { useParams } from 'react-router';
import { Button } from '@/components/ui/Button';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Spinner } from '@/components/ui/Spinner';
import { api } from '@/lib/api-client';
import { useApprovedInvoices } from '@/features/shipments/approved-invoices';
import { accountKeys, useCompany, type Invoice, type PrintHeader } from './account-api';
import { InvoiceDocument } from './InvoiceDocument';

/** All of a shipment's approved invoices, one per page: print them, or save them as one PDF. */
export default function ShipmentInvoicesPrintPage() {
  const shipmentId = Number(useParams().shipmentId);
  const { data: list, error } = useApprovedInvoices(shipmentId);
  const { data: company } = useCompany();
  const invoices = useQueries({
    queries: (list ?? []).map((i) => ({
      queryKey: accountKeys.invoice(i.id),
      queryFn: () => api.get<Invoice & { shipment: PrintHeader }>(`/finance/invoices/${i.id}`),
    })),
  });

  // the documents are English, left to right; so is the page while it shows
  useEffect(() => {
    const html = document.documentElement;
    const before = html.dir;
    html.dir = 'ltr';
    return () => {
      html.dir = before;
    };
  }, []);

  const ready = invoices.every((q) => q.data);
  useEffect(() => {
    const fileNo = invoices[0]?.data?.shipment.fileNo;
    if (fileNo) document.title = `INVOICES ${fileNo}`;
    return () => {
      document.title = 'HAMMER LINE';
    };
  }, [invoices]);

  if (error) return <div className="p-6"><ErrorBox error={error} /></div>;
  if (!list || !company || !ready) {
    return (
      <div className="grid min-h-screen place-items-center text-gold">
        <Spinner className="size-8" />
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-neutral-300 pb-10 print:bg-white print:pb-0">
      <div dir="rtl" className="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b border-line bg-surface px-4 py-3 print:hidden">
        <span className="text-sm text-muted">{list.length ? `${list.length} فاتورة معتمدة` : 'لا توجد فواتير معتمدة لهذه الشحنة'}</span>
        <div className="flex-1" />
        <Button icon={<Printer className="size-4" />} disabled={!list.length} onClick={() => window.print()}>
          طباعة / PDF
        </Button>
      </div>
      <div className="space-y-6 py-6 print:space-y-0 print:py-0">
        {invoices.map((q, n) =>
          q.data ? (
            <div key={q.data.id} className="print-sheet mx-auto shadow-2xl" style={{ width: '210mm', breakAfter: n < invoices.length - 1 ? 'page' : 'auto' }}>
              <InvoiceDocument invoice={q.data} company={company} />
            </div>
          ) : null,
        )}
      </div>
    </div>
  );
}
