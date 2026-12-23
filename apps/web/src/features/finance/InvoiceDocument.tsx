import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { SIGNATURE_FONT, SIGNATURE_INK, signatureSize } from '@/lib/signature-font';
import { amountInWords } from '@/lib/words';
import type { CompanySettings } from './account-api';
import { amount, containersText, invoiceNumber, invoiceTitle, issuerOf, lineWithVat, partiesOf, plain, printDate, printsLogo, stampOf, type PrintableInvoice, type Signer } from './invoice-format';

function Field({ label, children, small }: { label: string; children?: ReactNode; small?: boolean }) {
  return (
    <div className="flex gap-2 py-[3px]">
      <span className={`shrink-0 font-bold ${small ? 'text-[11px]' : ''}`}>{label}</span>
      <span>{children}</span>
    </div>
  );
}

/**
 * The invoice exactly as the office prints it today (English, left to right): company
 * header, shipment box, the lines, totals and the three signature boxes. The company
 * data comes from the settings; DRAFT / APPROVED / VOID is stamped across it.
 */
/**
 * The three signature boxes: issued by the client accountant, reviewed by the general
 * auditor, approved by the accounts manager. Each fills in once its step is done: the
 * signature (the name in Ruqaa), the name under a rule, and the date.
 */
/**
 * A signature that always fits its box: drawn at its usual size, then shrunk (once the
 * Ruqaa font is in) until it takes at most 80% of the box's width, whatever the name.
 */
function FittedSignature({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState(() => signatureSize(text));
  useLayoutEffect(() => {
    let alive = true;
    const fit = () => {
      const el = ref.current;
      const box = el?.parentElement;
      if (!el || !box || !alive) return;
      const room = box.clientWidth * 0.8;
      const base = signatureSize(text);
      // measured in the Ruqaa font itself, so the first paint (a fallback font) does not fool it
      const ctx = document.createElement('canvas').getContext('2d');
      if (!ctx) return;
      ctx.font = `700 ${base}px ${SIGNATURE_FONT}`;
      const wide = ctx.measureText(text).width;
      setSize(wide > room ? Math.max(10, Math.floor((base * room) / wide)) : base);
    };
    fit();
    void Promise.all([
      document.fonts?.load(`700 26px 'Aref Ruqaa Ink'`, text),
      document.fonts?.load(`700 26px 'Aref Ruqaa'`, text),
    ])
      .catch(() => undefined)
      .then(fit);
    return () => {
      alive = false;
    };
  }, [text]);
  return (
    <span
      ref={ref}
      dir="rtl"
      className="whitespace-nowrap"
      style={{ fontFamily: SIGNATURE_FONT, fontWeight: 700, fontSize: size, color: SIGNATURE_INK, transform: 'rotate(-4deg)', lineHeight: 1.1 }}
    >
      {text}
    </span>
  );
}

function Signatures({ invoice }: { invoice: PrintableInvoice }) {
  const boxes: [string, Signer | null | undefined][] = [
    ['إصدار', invoice.signers?.issued],
    ['مراجعة', invoice.signers?.reviewed],
    ['اعتماد', invoice.signers?.approved],
  ];
  return (
    <table className="mt-6 w-[95%] table-fixed border-collapse text-center" dir="rtl" style={{ marginInline: 'auto', breakInside: 'avoid' }}>
      <thead>
        <tr>
          {boxes.map(([title]) => (
            <th key={title} className="w-1/3 border-2 border-black py-1 font-bold">
              {title}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr>
          {boxes.map(([title, s]) => (
            <td key={title} className="border-2 border-black px-3 pt-1 pb-1.5 align-bottom">
              <div className="grid h-[17mm] place-items-center overflow-hidden">
                {s ? <FittedSignature text={s.signature} /> : null}
              </div>
              <div className="mx-auto w-4/5 border-t border-black/60 pt-0.5 text-[11px] leading-tight font-semibold break-words">{s?.name ?? '\u00a0'}</div>
              <div className="text-[9px] leading-tight text-black/60" dir="ltr">
                {s?.at ? printDate(s.at) : '\u00a0'}
              </div>
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}

export function InvoiceDocument({ invoice, company: settings }: { invoice: PrintableInvoice; company: CompanySettings }) {
  // the company it was issued in the name of (HAMMER LINE, HORUS NEW)
  const company = issuerOf(invoice, settings);
  const s = invoice.shipment;
  const clearance = invoice.type !== 'STATEMENT'; // CLEARANCE, TRUCKING and the بيان سعر print alike
  const priceStatement = invoice.type === 'PRICE_STATEMENT';
  // فاتورة إضافية: the seller (above) and the buyer only, nothing of the shipment
  const extra = invoice.type === 'EXTRA';
  const parties = partiesOf(s);
  const stamp = stampOf(invoice);
  const [c40, c20, lcl] = containersText(s.containers);

  return (
    <div dir="ltr" className="invoice-page relative mx-auto overflow-hidden bg-white px-8 py-8 text-[13px] leading-snug text-black" style={{ width: '210mm', minHeight: '297mm', fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 flex items-center justify-center select-none"
        style={{ color: stamp.color, opacity: 0.12, fontSize: 120, fontWeight: 900, transform: 'rotate(-28deg)' }}
      >
        {stamp.text}
      </div>

      <header className="flex items-start justify-between gap-6">
        {printsLogo(company.name) ? (
          <img src="/logo-full.png" alt={company.name} className="h-28 w-auto object-contain" />
        ) : (
          <div className="max-w-[40%] text-[22px] font-extrabold leading-tight">{company.name}</div>
        )}
        <div className="max-w-[58%] space-y-2 text-[13px]">
          <div>{company.address}</div>
          <div>Tax Number.:{company.taxNumber}</div>
          <div>CR Number: {company.crNumber}</div>
          {company.emails.length > 0 && <div className="text-[12px]">E-mail: {company.emails.map((e) => e.toUpperCase()).join('-')}</div>}
        </div>
        {invoice.etaQr && (
          // valid on the tax portal: its QR code opens the invoice there
          <div className="shrink-0 text-center text-[9px]">
            <img src={invoice.etaQr} alt="E-INVOICE QR" className="size-24" />
            <div>E-INVOICE</div>
            {invoice.etaUuid && <div className="max-w-24 break-all">{invoice.etaUuid}</div>}
          </div>
        )}
      </header>

      {priceStatement ? (
        <div className="mt-4" />
      ) : (
        <h1 className="mt-4 text-center text-3xl underline underline-offset-4">{invoiceTitle(invoice)}</h1>
      )}
      {!clearance && <div className="mt-3 font-bold">Date {printDate(invoice.invoiceDate)}</div>}

      {extra ? (
        <section className="mt-2 grid grid-cols-2 border-2 border-black px-1 py-1">
          <div>
            <Field label="Invoice Number:">{invoiceNumber(invoice)}</Field>
            <Field label="Invoice Date:">{printDate(invoice.invoiceDate)}</Field>
            <Field label="Currency :">{invoice.currency}</Field>
          </div>
          <div>
            <Field label="Bill To :">{s.factory.name}</Field>
            <Field label="Address :">{s.factory.address}</Field>
            <Field label="Tax No :">{s.factory.taxNumber}</Field>
          </div>
        </section>
      ) : (
      <section className="mt-2 grid grid-cols-2 border-2 border-black px-1 py-1">
        <div>
          {clearance ? (
            <>
              {/* the بيان سعر is not an invoice: no number on it */}
              {/* its tax serial, once given, is its number */}
              {!priceStatement && <Field label="Invoice Number:">{invoiceNumber(invoice)}</Field>}
              <Field label="Invoice Date:">{printDate(invoice.invoiceDate)}</Field>
              <Field label="Value Date:">{printDate(invoice.valueDate)}</Field>
            </>
          ) : (
            <Field label="Customer name :">{s.factory.name}</Field>
          )}
          <Field label="Currency :">{invoice.currency}</Field>
          <Field label="HB/L NO. :">{s.hblNumber}</Field>
          <Field label="POD :">{s.pod}</Field>
          <Field label="Container Numbers :" small>
            {s.containerNumbers.join(' - ')}
          </Field>
          <Field label="Shipper :">{parties.shipper}</Field>
          <Field label="Notify :" />
          <Field label="Certificate No:">{s.certificateNo}</Field>
          <Field label="RELEASE DATE :">{printDate(s.releaseDate)}</Field>
          {clearance && <Field label="Customer Ref :">{invoice.customerRef}</Field>}
        </div>
        <div>
          {clearance ? (
            <>
              <Field label="Bill To :">{s.factory.name}</Field>
              <Field label="Address :">{s.factory.address}</Field>
              <Field label="Tax No :">{s.factory.taxNumber}</Field>
            </>
          ) : (
            <Field label="Address :">{s.factory.address}</Field>
          )}
          <Field label="Operation :">{s.fileNo}</Field>
          <Field label="MB/L NO. :">{s.mblNumber}</Field>
          <Field label="POL :">{s.pol}</Field>
          <Field label="Vessel :">{s.vessel}</Field>
          <div className="flex gap-6 py-[3px]">
            <span className="font-bold">Containers :</span>
            <span>{c40}</span>
            <span className="border-l-2 border-black pl-1">{c20}</span>
            <span className="border-l-2 border-black pl-1">{lcl}</span>
          </div>
          <Field label="Commodity :">{s.commodity}</Field>
          <Field label="Consignee :">{parties.consignee}</Field>
          <Field label="Weight :">{plain(s.weight)}</Field>
        </div>
      </section>
      )}

      {clearance ? (
        <>
          <table className="mt-3 w-full border-collapse text-center">
            <thead>
              <tr style={{ background: '#efe6a3' }}>
                {['No', 'Product Description', 'Quantity', 'Unit price', 'Total'].map((h) => (
                  <th key={h} className="border-2 border-black px-2 py-1">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {invoice.lines.map((l) => (
                <tr key={l.id} className="font-bold">
                  <td className="border-2 border-black px-2 py-1">{l.lineNo}</td>
                  <td className="border-2 border-black px-2 py-1">
                    <LineWords text={l.description} />
                  </td>
                  <td className="border-2 border-black px-2 py-1">{plain(l.quantity)}</td>
                  <td className="border-2 border-black px-2 py-1">{plain(l.unitPrice)}</td>
                  <td className="border-2 border-black px-2 py-1">{plain(lineWithVat(invoice, l.total))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <table className="mt-0 ml-auto w-[45%] border-collapse">
            <tbody>
              <TotalRow label="SubTotal" value={amount(invoice.subtotal)} />
              <TotalRow label={priceStatement ? 'VAT' : `VAT ${plain(invoice.vatRate)}%`} value={amount(invoice.vatAmount)} />
              {!priceStatement && !extra && <TotalRow label="W.H.T" value={amount(invoice.wht)} />}
              <TotalRow label="Invoice Total (Currency)" value={`${amount(invoice.total)}      (${invoice.currency})`} />
              <TotalRow label={`Currency: ${invoice.currency}`} />
              <TotalRow label="Total In words:" value={amountInWords(invoice.total, invoice.currency)} />
              <TotalRow label="Note:" value={invoice.voidedAt ? invoice.notes : ''} />
            </tbody>
          </table>
        </>
      ) : (
        <>
          <table className="mt-3 w-full border-collapse text-center">
            <thead>
              <tr style={{ background: '#9db7d5' }}>
                <th className="border-2 border-black px-2 py-1">Description</th>
                <th className="w-[30%] border-2 border-black px-2 py-1">Amount</th>
              </tr>
            </thead>
            <tbody>
              {invoice.lines.map((l) => (
                <tr key={l.id} className="font-bold">
                  <td className="border-2 border-black px-2 py-1">
                    <LineWords text={l.description} />
                  </td>
                  <td className="border-2 border-black px-2 py-1">{plain(l.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <table className="ml-auto w-[38%] border-collapse">
            <tbody>
              <TotalRow label="SubTotal" value={plain(invoice.total)} />
              <tr>
                <td colSpan={2} className="border-2 border-black px-2 py-1 font-bold">
                  Total In words:
                </td>
              </tr>
              <tr>
                <td colSpan={2} className="border-2 border-black px-2 py-1 text-center">
                  {amountInWords(invoice.total, invoice.currency)}
                </td>
              </tr>
            </tbody>
          </table>
        </>
      )}

      <Signatures invoice={invoice} />
    </div>
  );
}

function TotalRow({ label, value }: { label: string; value?: ReactNode }) {
  return (
    <tr>
      <td className="border-2 border-black px-2 py-1 font-bold whitespace-nowrap">{label}</td>
      <td className="border-2 border-black px-2 py-1 text-center">{value}</td>
    </tr>
  );
}

/** A line's words; its charges («(2,100.00 + BANK CHARGES 15.00)») on a smaller line under them. */
function LineWords({ text }: { text: string }) {
  const m = / (\([\d,.]+ \+ (?:BANK CHARGES|VISA COMMISSION) [\d,.]+\))$/.exec(text);
  if (!m) return <>{text}</>;
  return (
    <>
      {text.slice(0, m.index)}
      <div className="text-[11px] font-normal text-neutral-600">{m[1]}</div>
    </>
  );
}
