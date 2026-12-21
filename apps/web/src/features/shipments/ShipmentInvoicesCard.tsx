import { Download, ExternalLink, Eye, FileText, Printer, Receipt } from 'lucide-react';
import { api } from '@/lib/api-client';
import { toastError } from '@/lib/mutations';
import { useState } from 'react';
import { Link } from 'react-router';
import { Badge, IconButton } from '@/components/ui/misc';
import { formatDate } from '@/lib/format';
import { money } from '@/features/finance/api';
import { useApprovedInvoices, type ApprovedInvoice, type EtaStatus } from './approved-invoices';
import { InvoiceDrawer } from '@/features/finance/InvoiceDrawer';
import { invoiceNumber, typedSerial } from '@/features/finance/invoice-format';

const ETA: Record<EtaStatus, { label: string; tone: 'success' | 'warning' | 'danger' | 'muted' }> = {
  SUBMITTED: { label: 'بانتظار فحص المنظومة', tone: 'warning' },
  VALID: { label: 'صحيحة على المنظومة', tone: 'success' },
  INVALID: { label: 'غير صحيحة على المنظومة', tone: 'danger' },
  REJECTED: { label: 'رفضتها المنظومة', tone: 'danger' },
  CANCELLED: { label: 'ملغاة على المنظومة', tone: 'muted' },
};

/** The tax portal's PDF (kept on our side), opened in a new tab. */
async function openEtaPdf(path: string) {
  const tab = window.open('', '_blank');
  try {
    const blob = await api.download(path);
    const url = URL.createObjectURL(blob);
    if (tab) tab.location.href = url;
    else window.open(url, '_blank');
  } catch (e) {
    tab?.close();
    toastError(e);
  }
}

const typeLabel = (i: ApprovedInvoice) =>
  i.type === 'PRICE_STATEMENT' ? 'بيان سعر' : i.type === 'EXTRA' ? 'فاتورة إضافية' : i.supplement ? `${i.type} استكمالي ${i.supplement}` : i.type;

/**
 * The fifth card of the documents tab: the shipment's invoices once through their whole
 * approval (never one waiting, refused or voided), shown as they print now. For whom it
 * is given (shipments.invoices.view: the CEO, the client accountant, the accounts manager
 * and financial relations).
 */
export function ShipmentInvoicesCard({ shipmentId }: { shipmentId: number }) {
  const { data: invoices = [], isLoading } = useApprovedInvoices(shipmentId);
  const [opened, setOpened] = useState<number | null>(null);
  return (
    <section className={`rounded-2xl border p-3 ${invoices.length ? 'border-success/40' : 'border-line'}`}>
      <div className="mb-2 flex items-center gap-2">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-gold/10 text-gold">
          <Receipt className="size-4" />
        </span>
        <h4 className="font-bold">الفواتير</h4>
        <span className="ms-auto text-xs text-muted">{isLoading ? '…' : invoices.length ? `${invoices.length} معتمدة` : 'بعد الاعتماد النهائي'}</span>
      </div>
      {invoices.length === 0 ? (
        <div className="py-2 text-center text-sm text-muted">{isLoading ? '' : 'تظهر هنا فواتير الشحنة بعد اعتمادها النهائي'}</div>
      ) : (
        <div className="space-y-2">
          {invoices.map((i) => (
            <div key={i.id} className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/40 p-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-gold/10 text-gold">
                <FileText className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">
                  <bdi dir="ltr">{invoiceNumber(i)}</bdi> <span className="text-xs font-normal text-muted">{typeLabel(i)}</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                  <bdi>{formatDate(i.invoiceDate)}</bdi>
                  <span>·</span>
                  <bdi dir="ltr">{money(i.total, i.currency)}</bdi>
                  {/* its typed serial is its number now; the original kept beside it */}
                  {typedSerial(i) && (
                    <>
                      <span>·</span>
                      <bdi dir="ltr" className="text-muted">{i.invoiceNo}</bdi>
                    </>
                  )}
                  {i.etaStatus && <Badge tone={ETA[i.etaStatus].tone}>{ETA[i.etaStatus].label}</Badge>}
                </div>
              </div>
              {/* valid on the tax portal: its own PDF and our print with the QR, nothing else */}
              {i.etaStatus === 'VALID' ? (
                <>
                  <button type="button" onClick={() => void openEtaPdf(`/finance/invoices/${i.id}/eta-pdf`)} className="focus-ring inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-gold px-2.5 text-xs font-bold text-black hover:bg-gold/90">
                    <Download className="size-3.5" /> PDF الضرايب
                  </button>
                  <Link to={`/print/invoices/${i.id}`} target="_blank" className="focus-ring inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-gold/50 px-2.5 text-xs font-bold text-gold hover:bg-gold/10" aria-label={`نسختنا من ${i.invoiceNo} بكود الضرائب`}>
                    <Printer className="size-3.5" /> نسختنا بالـQR
                  </Link>
                </>
              ) : (
                <Link
                  to={`/print/invoices/${i.id}`}
                  target="_blank"
                  className="focus-ring rounded-lg p-3 text-muted hover:bg-gold/10 hover:text-gold sm:p-2"
                  title="طباعة / PDF"
                  aria-label={`طباعة ${i.invoiceNo} أو حفظها PDF`}
                >
                  <ExternalLink className="size-4" />
                </Link>
              )}
              <IconButton label={`عرض ${i.invoiceNo}`} onClick={() => setOpened(i.id)}>
                <Eye className="size-4" />
              </IconButton>
            </div>
          ))}
          {/* the credit and debit notes valid on the portal: their PDF from it */}
          {invoices.flatMap((i) =>
            (i.adjustments ?? []).map((n) => (
              <div key={`n${n.id}`} className="ms-6 flex items-center gap-3 rounded-xl border border-dashed border-line p-2 text-sm">
                <span className="min-w-0 flex-1 truncate">
                  {Number(n.deltaSubtotal) < 0 ? 'إشعار دائن' : 'إشعار مدين'} على <bdi dir="ltr">{invoiceNumber(i)}</bdi>
                  {n.etaNo && (
                    <>
                      {' '}
                      · <bdi dir="ltr">{n.etaNo}</bdi>
                    </>
                  )}
                </span>
                <button type="button" onClick={() => void openEtaPdf(`/finance/invoices/notes/${n.id}/eta-pdf`)} className="focus-ring inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-gold px-2.5 text-xs font-bold text-black hover:bg-gold/90">
                  <Download className="size-3.5" /> PDF الضرايب
                </button>
              </div>
            )),
          )}
          <Link
            to={`/print/shipment-invoices/${shipmentId}`}
            target="_blank"
            className="flex items-center justify-center gap-2 rounded-xl border border-line py-2 text-sm font-semibold text-gold hover:bg-gold/10"
          >
            <Printer className="size-4" /> طباعة كل الفواتير / PDF
          </Link>
        </div>
      )}
      <InvoiceDrawer invoiceId={opened} onClose={() => setOpened(null)} />
    </section>
  );
}
