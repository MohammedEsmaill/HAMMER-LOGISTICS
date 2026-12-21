import { signatureImage } from '@/lib/signature-font';
import { amountInWords } from '@/lib/words';
import type { CompanySettings } from './account-api';
import { containersText, invoiceNumber, invoiceTitle, issuerOf, lineWithVat, printsLogo, partiesOf, plain, printDate, stampOf, type PrintableInvoice, type Signer } from './invoice-format';

/**
 * The invoice as an Excel sheet laid out like the office's current .xls files:
 * company block, the shipment box, the lines, totals, the signature row.
 * exceljs is loaded only when someone exports.
 */
export async function downloadInvoiceExcel(invoice: PrintableInvoice, settings: CompanySettings) {
  // the company it was issued in the name of (HAMMER LINE, HORUS NEW)
  const company = issuerOf(invoice, settings);
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(invoice.invoiceNo.replace(/[\\/*?:[\]]/g, '-').slice(0, 31), {
    pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1 },
  });
  // three signature boxes of two columns each, all as wide (40 characters)
  const WIDTHS = [22, 18, 18, 22, 20, 20];
  ws.columns = WIDTHS.map((width) => ({ width }));
  const s = invoice.shipment;
  const clearance = invoice.type !== 'STATEMENT'; // CLEARANCE, TRUCKING and the بيان سعر print alike
  const priceStatement = invoice.type === 'PRICE_STATEMENT';
  // فاتورة إضافية: the seller (above) and the buyer only, nothing of the shipment
  const extra = invoice.type === 'EXTRA';
  const parties = partiesOf(s);
  const border = { style: 'thin' as const };
  const box = { top: border, left: border, bottom: border, right: border };
  const bold = { bold: true };

  if (!printsLogo(company.name)) {
    // another company than HAMMER LINE: its name in place of the logo
    ws.getCell('A2').value = company.name;
    ws.getCell('A2').font = { bold: true, size: 16 };
  } else {
    try {
      const blob = await (await fetch('/logo-full.png')).blob();
      const base64 = await new Promise<string>((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result).split(',')[1]);
        r.readAsDataURL(blob);
      });
      const id = wb.addImage({ base64, extension: 'png' });
      ws.addImage(id, { tl: { col: 0, row: 0 }, ext: { width: 230, height: 110 } });
    } catch {
      // the sheet is still useful without the logo
    }
  }

  ws.getCell('C2').value = company.address;
  ws.getCell('C3').value = `Tax Number.:${company.taxNumber}`;
  ws.getCell('C4').value = `CR Number: ${company.crNumber}`;
  ws.getCell('C5').value = company.emails.length ? `E-mail: ${company.emails.map((e) => e.toUpperCase()).join('-')}` : '';
  ws.mergeCells('C2:F2');
  ws.mergeCells('C5:F5');

  ws.mergeCells('A8:F8');
  const title = ws.getCell('A8');
  title.value = invoiceTitle(invoice);
  title.font = { size: 18, underline: true };
  title.alignment = { horizontal: 'center' };
  ws.getCell('A9').value = stampOf(invoice).text;
  ws.getCell('A9').font = { bold: true, color: { argb: 'FF9CA3AF' } };

  const [c40, c20, lcl] = containersText(s.containers);
  const left: [string, string][] = clearance
    ? [
        // the بيان سعر is not an invoice: no number on it
        // its tax serial, once given, is its number
        ...(priceStatement ? [] : ([['Invoice Number:', invoiceNumber(invoice)]] as [string, string][])),
        ['Invoice Date:', printDate(invoice.invoiceDate)],
        ['Value Date:', printDate(invoice.valueDate)],
      ]
    : [['Customer name :', s.factory.name], ['Date :', printDate(invoice.invoiceDate)]];
  if (extra) left.splice(2, 1);
  if (!extra)
  left.push(
    ['Currency :', invoice.currency],
    ['HB/L NO. :', s.hblNumber ?? ''],
    ['POD :', s.pod ?? ''],
    ['Container Numbers :', s.containerNumbers.join(' - ')],
    ['Shipper :', parties.shipper],
    ['Notify :', ''],
    ['Certificate No:', s.certificateNo ?? ''],
    ['RELEASE DATE :', printDate(s.releaseDate)],
  );
  if (extra) left.push(['Currency :', invoice.currency]);
  else if (clearance) left.push(['Customer Ref :', invoice.customerRef ?? '']);
  const right: [string, string][] = extra
    ? [['Bill To :', s.factory.name], ['Address :', s.factory.address], ['Tax No :', s.factory.taxNumber]]
    : [
    ...(clearance
      ? ([['Bill To :', s.factory.name], ['Address :', s.factory.address], ['Tax No :', s.factory.taxNumber]] as [string, string][])
      : ([['Address :', s.factory.address], ['', '']] as [string, string][])),
    ['Operation :', s.fileNo],
    ['MB/L NO. :', s.mblNumber ?? ''],
    ['POL :', s.pol ?? ''],
    ['Vessel :', s.vessel ?? ''],
    ['Containers :', `${c40} | ${c20} | ${lcl}`],
    ['Commodity :', s.commodity],
    ['Consignee :', parties.consignee],
    ['Weight :', plain(s.weight)],
  ];
  /**
   * A cell over `span` columns (merged), boxed and wrapped. A text longer than its width
   * gets its row tall enough here: left to Excel or LibreOffice, the row grows after the
   * pictures are placed, and the signatures end up a row too high.
   */
  const put = (
    col: number,
    value: string | number,
    opts: { bold?: boolean; span?: number; align?: 'left' | 'center'; money?: boolean; border?: boolean } = {},
  ) => {
    const span = opts.span ?? 1;
    if (span > 1) ws.mergeCells(row, col, row, col + span - 1);
    const c = ws.getCell(row, col);
    c.value = value;
    c.alignment = { horizontal: opts.align ?? 'center', vertical: 'middle', wrapText: true };
    if (opts.bold) c.font = bold;
    if (opts.money && typeof value === 'number') c.numFmt = '#,##0.00';
    if (opts.border !== false) for (let k = 0; k < span; k++) ws.getCell(row, col + k).border = box;
    const chars = WIDTHS.slice(col - 1, col - 1 + span).reduce((t, w) => t + w, 0);
    const lines = Math.ceil((String(value).length * (opts.bold ? 1.15 : 1.05)) / chars);
    const r = ws.getRow(row);
    if (lines > 1) r.height = Math.max(r.height ?? 15, lines * 15);
  };

  // the details, in a frame: left the label in A and its value over B:C, right the label in
  // D and its value over E:F, as on the printed invoice
  let row = 11;
  const first = row;
  for (let i = 0; i < Math.max(left.length, right.length); i++, row++) {
    const [l1, l2] = left[i] ?? ['', ''];
    const [r1, r2] = right[i] ?? ['', ''];
    put(1, l1, { bold: true, align: 'left', border: false });
    put(2, l2, { span: 2, border: false });
    put(4, r1, { bold: true, align: 'left', border: false });
    put(5, r2, { span: 2, border: false });
  }
  for (let r = first; r < row; r++)
    for (let c = 1; c <= 6; c++)
      ws.getCell(r, c).border = {
        ...(r === first ? { top: border } : {}),
        ...(r === row - 1 ? { bottom: border } : {}),
        ...(c === 1 ? { left: border } : {}),
        ...(c === 6 ? { right: border } : {}),
      };
  row++;

  /** The table head: each title over its own columns. */
  const head = (cells: [string, number][], color: string) => {
    let col = 1;
    for (const [h, span] of cells) {
      put(col, h, { bold: true, span });
      for (let k = 0; k < span; k++) ws.getCell(row, col + k).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } };
      col += span;
    }
    row++;
  };

  if (clearance) {
    // No | Product Description (B:C) | Quantity | Unit price | Total
    head(
      [
        ['No', 1],
        ['Product Description', 2],
        ['Quantity', 1],
        ['Unit price', 1],
        ['Total', 1],
      ],
      'FFEFE6A3',
    );
    for (const l of invoice.lines) {
      put(1, l.lineNo, bold);
      put(2, l.description, { bold: true, span: 2 });
      put(4, Number(l.quantity), bold);
      put(5, Number(l.unitPrice), { bold: true, money: true });
      put(6, lineWithVat(invoice, l.total), { bold: true, money: true });
      row++;
    }
    // the totals under Quantity … Total: the label in D, the value over E:F
    const totals: [string, string | number][] = [
      ['SubTotal', Number(invoice.subtotal)],
      [priceStatement ? 'VAT' : `VAT ${plain(invoice.vatRate)}%`, Number(invoice.vatAmount)],
      ...(priceStatement || extra ? [] : ([['W.H.T', Number(invoice.wht)]] as [string, number][])),
      ['Invoice Total (Currency)', `${Number(invoice.total).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${invoice.currency})`],
      [`Currency: ${invoice.currency}`, ''],
      ['Total In words:', amountInWords(invoice.total, invoice.currency)],
      ['Note:', ''],
    ];
    for (const [label, value] of totals) {
      put(4, label, { bold: true });
      put(5, value, { span: 2, money: true });
      row++;
    }
  } else {
    // Description (A:E) | Amount
    head(
      [
        ['Description', 5],
        ['Amount', 1],
      ],
      'FF9DB7D5',
    );
    for (const l of invoice.lines) {
      put(1, l.description, { bold: true, span: 5 });
      put(6, Number(l.total), { bold: true, money: true });
      row++;
    }
    put(4, 'SubTotal', { bold: true });
    put(5, Number(invoice.total), { span: 2, money: true });
    row++;
    put(4, 'Total In words:', { bold: true });
    put(5, amountInWords(invoice.total, invoice.currency), { span: 2 });
    row++;
  }

  // the three boxes, right to left: issued, reviewed, approved; each with the signature
  // (or the name alone) and the date once its step is done
  row += 2;
  const boxes: [string, Signer | null | undefined][] = [
    ['اعتماد', invoice.signers?.approved],
    ['مراجعة', invoice.signers?.reviewed],
    ['إصدار', invoice.signers?.issued],
  ];
  boxes.forEach(([h], i) => put(i * 2 + 1, h, { bold: true, span: 2 }));
  row++;
  const HEIGHT = 48; // points
  ws.getRow(row).height = HEIGHT;
  // the Ruqaa signature as a picture (Excel cannot carry the font), held by both corners
  // over its whole box: the picture has the box's shape with the name in its middle, so
  // it stays centred whatever width Excel or LibreOffice gives the columns
  const boxRatio = ((WIDTHS[0] + WIDTHS[1]) * 7 + 10) / ((HEIGHT * 4) / 3);
  for (const [i, [, s]] of boxes.entries()) {
    put(i * 2 + 1, '', { span: 2 });
    if (!s) continue;
    const png = await signatureImage(s.signature, boxRatio);
    const id = wb.addImage({ base64: png.url.split(',')[1], extension: 'png' });
    // rows count from 0 here: this row is row - 1
    ws.addImage(id, {
      tl: { col: i * 2, row: row - 1 },
      br: { col: i * 2 + 2, row },
      editAs: 'oneCell',
      // exceljs takes plain {col, row} corners; its types only describe its own Anchor
    } as unknown as Parameters<typeof ws.addImage>[1]);
  }
  row++;
  boxes.forEach(([, s], i) => {
    put(i * 2 + 1, s?.name ?? '', { bold: true, span: 2 });
  });
  row++;
  boxes.forEach(([, s], i) => {
    put(i * 2 + 1, s?.at ? printDate(s.at) : '', { span: 2 });
  });

  const buffer = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${clearance ? 'INVOICE' : 'STATEMENT'} ${invoice.invoiceNo.replace(/\//g, '-')}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}
