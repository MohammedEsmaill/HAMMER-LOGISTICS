import type { CompanySettings } from '../finance/account-api';
import { logoImage, SheetWriter } from '../finance/report-excel';

/** The attendance (a day or a month) as an .xlsx on the company letterhead. */
export async function downloadAttendanceExcel(company: CompanySettings, title: string, headers: string[], rows: (string | number)[][]) {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  const logo = await logoImage(wb);
  const ws = wb.addWorksheet('الحضور');
  ws.views = [{ rightToLeft: true }];
  ws.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  const sheet = new SheetWriter(ws, headers.length);
  sheet.letterhead(company, title, `${rows.length} مستخدم`, [new Date().toLocaleString('en-GB')], logo);
  sheet.table(
    headers.map((header, i) => ({ header, width: i === 0 ? 26 : 16 })),
    rows,
  );
  const buffer = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${title}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}
