import { signatureImage } from '@/lib/signature-font';
import { amountInWords } from '@/lib/words';
import type { CompanySettings } from './account-api';
import { containersText, lineWithVat, plain, printDate, stampOf, type PrintableInvoice, type Signer } from './invoice-format';

/**
 * The invoice as an Excel sheet laid out like the office's current .xls files:
 * company block, the shipment box, the lines, totals, the signature row.
 * exceljs is loaded only when someone exports.
 */
export async function downloadInvoiceExcel(invoice: PrintableInvoice, company: CompanySettings) {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(invoice.invoiceNo.replace(/[\\/*?:[\]]/g, '-').slice(0, 31), {
    pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1 },
  });
  // three signature boxes of two columns each, all as wide (40 characters)
  const WIDTHS = [18, 22, 18, 22, 20, 20];
  ws.columns = WIDTHS.map((width) => ({ width }));
  const s = invoice.shipment;
  const clearance = invoice.type !== 'STATEMENT'; // CLEARANCE and TRUCKING print alike
  const border = { style: 'thin' as const };
  const box = { top: border, left: border, bottom: border, right: border };
  const bold = { bold: true };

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

  ws.getCell('C2').value = company.address;
  ws.getCell('C3').value = `Tax Number.:${company.taxNumber}`;
  ws.getCell('C4').value = `CR Number: ${company.crNumber}`;
  ws.getCell('C5').value = company.emails.length ? `E-mail: ${company.emails.map((e) => e.toUpperCase()).join('-')}` : '';
  ws.mergeCells('C2:F2');
  ws.mergeCells('C5:F5');

  ws.mergeCells('A8:F8');
  const title = ws.getCell('A8');
  title.value = clearance ? 'INVOICE' : `STATEMENT ${invoice.invoiceNo}`;
  title.font = { size: 18, underline: true };
  title.alignment = { horizontal: 'center' };
  ws.getCell('A9').value = stampOf(invoice).text;
  ws.getCell('A9').font = { bold: true, color: { argb: 'FF9CA3AF' } };

  const [c40, c20, lcl] = containersText(s.containers);
  const left: [string, string][] = clearance
    ? [
        ['Invoice Number:', invoice.invoiceNo],
        ['Invoice Date:', printDate(invoice.invoiceDate)],
        ['Value Date', printDate(invoice.valueDate)],
      ]
    : [['Custmoer name :', s.factory.name], ['Date', printDate(invoice.invoiceDate)]];
  left.push(
    ['Currency :', invoice.currency],
    ['HB/L NO. :', s.hblNumber ?? ''],
    ['POD :', s.pod ?? ''],
    ['Container Numbers :', s.containerNumbers.join(' - ')],
    ['Shipper :', s.factory.name],
    ['Notify :', ''],
    ['Certificate No:', s.certificateNo ?? ''],
    ['RELEASE DATE :', printDate(s.releaseDate)],
  );
  if (clearance) left.push(['Customer Ref :', invoice.customerRef ?? '']);
  const right: [string, string][] = [
    ...(clearance
      ? ([['Bill To :', s.factory.name], ['Address :', s.factory.address], ['Tax No :', s.factory.taxNumber]] as [string, string][])
      : ([['Address :', s.factory.address], ['', '']] as [string, string][])),
    ['Operation :', s.fileNo],
    ['MB/L NO. :', s.mblNumber ?? ''],
    ['POL :', s.pol ?? ''],
    ['Vessel :', s.vessel ?? ''],
    ['Containers :', `${c40} | ${c20} | ${lcl}`],
    ['Commodity :', s.commodity],
    ['Consignee :', s.consignee],
    ['Weight :', plain(s.weight)],
  ];
  let row = 11;
  for (let i = 0; i < Math.max(left.length, right.length); i++, row++) {
    const [l1, l2] = left[i] ?? ['', ''];
    const [r1, r2] = right[i] ?? ['', ''];
    ws.getCell(row, 1).value = l1;
    ws.getCell(row, 1).font = bold;
    ws.getCell(row, 2).value = l2;
    ws.getCell(row, 3).value = r1;
    ws.getCell(row, 3).font = bold;
    ws.getCell(row, 4).value = r2;
  }
  row++;

  const head = (cells: string[], color: string) => {
    cells.forEach((h, i) => {
      const c = ws.getCell(row, i + 1);
      c.value = h;
      c.font = bold;
      c.border = box;
      c.alignment = { horizontal: 'center' };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } };
    });
    row++;
  };
  /**
   * A boxed, centred, wrapped cell. A text longer than its cell (or the `span` columns it
   * is merged over) gets its row tall enough here: left to Excel or LibreOffice, the row
   * grows after the pictures are placed, and the signatures end up a row too high.
   */
  const put = (col: number, value: string | number, opts: { bold?: boolean; span?: number } = {}) => {
    const c = ws.getCell(row, col);
    c.value = value;
    c.border = box;
    c.alignment = { horizontal: 'center', wrapText: true };
    if (opts.bold) c.font = bold;
    const chars = WIDTHS.slice(col - 1, col - 1 + (opts.span ?? 1)).reduce((t, w) => t + w, 0);
    const lines = Math.ceil((String(value).length * (opts.bold ? 1.15 : 1.05)) / chars);
    const r = ws.getRow(row);
    if (lines > 1) r.height = Math.max(r.height ?? 15, lines * 15);
  };

  if (clearance) {
    head(['No', 'Product Description', 'Quantity', 'Unit price', 'Total'], 'FFEFE6A3');
    for (const l of invoice.lines) {
      put(1, l.lineNo, bold);
      put(2, l.description, bold);
      put(3, Number(l.quantity), bold);
      put(4, Number(l.unitPrice), bold);
      put(5, lineWithVat(invoice, l.total), bold);
      row++;
    }
    const totals: [string, string | number][] = [
      ['SubTotal', Number(invoice.subtotal)],
      [`VAT ${plain(invoice.vatRate)}%`, Number(invoice.vatAmount)],
      ['W.H.T', Number(invoice.wht)],
      ['Invoice Total (Currency)', `${plain(invoice.total)} (${invoice.currency})`],
      [`Currency: ${invoice.currency}`, ''],
      ['Total In words:', amountInWords(invoice.total, invoice.currency)],
      ['Note:', ''],
    ];
    for (const [label, value] of totals) {
      put(4, label, { bold: true });
      put(5, value, { span: 2 });
      ws.mergeCells(row, 5, row, 6);
      row++;
    }
  } else {
    head(['Description', '', '', 'Amount'], 'FF9DB7D5');
    ws.mergeCells(row - 1, 1, row - 1, 3);
    for (const l of invoice.lines) {
      put(1, l.description, { bold: true, span: 3 });
      ws.mergeCells(row, 1, row, 3);
      put(4, Number(l.total), bold);
      row++;
    }
    put(3, 'SubTotal', bold);
    put(4, Number(invoice.total));
    row++;
    put(3, 'Total In words:', bold);
    ws.mergeCells(row, 3, row, 4);
    row++;
    put(3, amountInWords(invoice.total, invoice.currency), { span: 2 });
    ws.mergeCells(row, 3, row, 4);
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
  const merge = (r: number, i: number) => ws.mergeCells(r, i * 2 + 1, r, i * 2 + 2);
  boxes.forEach(([h], i) => {
    put(i * 2 + 1, h, { bold: true });
    merge(row, i);
  });
  row++;
  const HEIGHT = 48; // points
  ws.getRow(row).height = HEIGHT;
  // the Ruqaa signature as a picture (Excel cannot carry the font): at most 80% of its
  // box wide and inside the row, its proportions kept, in the middle of the box
  const colPx = (c: number) => Math.round(WIDTHS[c] * 7 + 5);
  const rowPx = (HEIGHT * 4) / 3;
  for (const [i, [, s]] of boxes.entries()) {
    put(i * 2 + 1, '');
    merge(row, i);
    if (!s) continue;
    const png = await signatureImage(s.signature);
    const [a, b] = [colPx(i * 2), colPx(i * 2 + 1)];
    const scale = Math.min(((a + b) * 0.8) / png.width, (rowPx * 0.9) / png.height);
    const [w, h] = [png.width * scale, png.height * scale];
    // a point across the box, in columns (a fraction of the one it falls in)
    const at = (px: number) => (px < a ? i * 2 + px / a : i * 2 + 1 + (px - a) / b);
    const top = (rowPx - h) / 2 / rowPx;
    const id = wb.addImage({ base64: png.url.split(',')[1], extension: 'png' });
    // held by both corners inside its own cell (rows count from 0: this row is row - 1),
    // so it stays in the box when Excel or LibreOffice resizes the rows above it
    ws.addImage(id, {
      tl: { col: at((a + b - w) / 2), row: row - 1 + top },
      br: { col: at((a + b + w) / 2), row: row - 1 + top + h / rowPx },
      editAs: 'oneCell',
      // exceljs takes plain {col, row} corners; its types only describe its own Anchor
    } as unknown as Parameters<typeof ws.addImage>[1]);
  }
  row++;
  boxes.forEach(([, s], i) => {
    put(i * 2 + 1, s?.name ?? '', { bold: true });
    merge(row, i);
  });
  row++;
  boxes.forEach(([, s], i) => {
    put(i * 2 + 1, s?.at ? printDate(s.at) : '');
    merge(row, i);
  });

  const buffer = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${clearance ? 'INVOICE' : 'STATEMENT'} ${invoice.invoiceNo.replace(/\//g, '-')}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}
