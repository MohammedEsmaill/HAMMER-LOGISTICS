import { AR } from '@/lib/format';
import type { CompanySettings } from '@/features/finance/account-api';
import { logoImage, SheetWriter, type Cell, type Col } from '@/features/finance/report-excel';
import type { ReportCell, ReportColumn, TableReport } from './table-report';

const toCol = (c: ReportColumn): Col => ({
  header: c.header,
  width: c.width ?? (c.kind === 'money' ? 15 : c.kind === 'date' ? 12 : c.kind === 'number' ? 10 : 18),
  money: c.kind === 'money',
  date: c.kind === 'date',
});

const toCell = (v: ReportCell, c: ReportColumn): Cell => {
  if (v === null || v === undefined || v === '') return null;
  if (c.kind === 'date' && typeof v === 'string') return new Date(`${v.slice(0, 10)}T00:00:00`);
  if ((c.kind === 'money' || c.kind === 'number') && typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) return Number(v);
  return v;
};

/** A page's report as an .xlsx on the company letterhead, one sheet: downloaded. */
export async function downloadTableExcel(report: TableReport, company: CompanySettings, generatedBy: string) {
  const blob = await tableExcelBlob(report, company, generatedBy);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${report.title} ${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // the browser takes the file (and its name) a moment after the click
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** The same .xlsx as a file, to send (a clearer's statement on WhatsApp). */
export async function tableExcelBlob(report: TableReport, company: CompanySettings, generatedBy: string): Promise<Blob> {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = company.name;
  wb.created = new Date();
  const logo = await logoImage(wb);
  const span = Math.max(4, ...report.sections.map((s) => s.columns.length));
  const ws = wb.addWorksheet(report.title.slice(0, 31).replace(/[\\/?*[\]:]/g, ' '));
  ws.views = [{ rightToLeft: true }];
  ws.pageSetup = { paperSize: 9, orientation: span > 7 ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  ws.headerFooter = { oddFooter: `&C${report.title} — صفحة &P من &N` };
  const sheet = new SheetWriter(ws, span);
  sheet.letterhead(
    company,
    report.title,
    report.filters.length ? report.filters.join('  ·  ') : 'بدون فلاتر',
    [
      `طلّعه: ${generatedBy}  ·  ${new Date().toLocaleString(AR)}`,
      ...(report.truncated ? ['التقرير كبير، واتعرض أول 5,000 سطر بس. ضيّق الفلاتر علشان تشوف الباقي.'] : []),
    ],
    logo,
  );
  if (report.summary?.length) {
    sheet.heading('الملخص');
    sheet.table(
      report.summary.map((s) => ({ header: s.label, width: 18 })),
      [report.summary.map((s) => s.value)],
    );
  }
  for (const s of report.sections) {
    if (s.title) sheet.heading(s.title);
    sheet.table(
      s.columns.map(toCol),
      s.rows.map((r) => r.map((v, i) => toCell(v, s.columns[i]))),
      (s.totals ?? []).map((r) => r.map((v, i) => toCell(v, s.columns[i]))),
    );
  }
  if (report.signatures) sheet.signatures();

  const buffer = await wb.xlsx.writeBuffer();
  return new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
