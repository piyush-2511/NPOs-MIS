import 'server-only';
import { createElement } from 'react';
import { formatDateNumeric, todayInIndia } from '@/lib/i18n/format';
import { renderPdf } from '@/lib/pdf/render';
import { ReportDocument, type ReportProps } from '@/lib/pdf/templates/ReportDocument';
import { toCsv } from './csv';
import { toWorkbook, toXlsx, type Sheet } from './xlsx';

export type TableCell = string | number | Date | null;
export type TableFormat = 'csv' | 'xlsx' | 'pdf';
const MIME = { csv: 'text/csv; charset=utf-8', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pdf: 'application/pdf' };

const two = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** 1,25,000.00, for printed tables. */
export const printedAmount = (n: number) => two.format(n);

const file = (name: string, format: TableFormat, bytes: Uint8Array) =>
  ({ fileName: `${name}-${todayInIndia()}.${format}`, mime: MIME[format], base64: Buffer.from(bytes).toString('base64') });

export async function pdfFile(name: string, props: Omit<ReportProps, 'generatedAt'>) {
  const generatedAt = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  return file(name, 'pdf', await renderPdf(createElement(ReportDocument, { ...props, generatedAt })));
}
export const excelFile = async (name: string, sheets: Sheet[]) => file(name, 'xlsx', await toWorkbook(sheets));

/** One table as a file. `amounts` are the columns with money, which are written with two decimals in a PDF. */
export async function tableFile(o: {
  title: string; fileName: string; headers: string[]; rows: TableCell[][]; format: TableFormat; locale: 'en' | 'hi'; orgName: string; lines?: string[]; amounts?: number[];
}) {
  if (o.format === 'csv') return file(o.fileName, 'csv', Buffer.from(toCsv(o.headers, o.rows), 'utf-8'));
  if (o.format === 'xlsx') return file(o.fileName, 'xlsx', await toXlsx(o.headers, o.rows, o.title));
  const text = (c: TableCell, i: number) => (c === null ? '' : c instanceof Date ? formatDateNumeric(c) : typeof c === 'number' && o.amounts?.includes(i) ? printedAmount(c) : String(c));
  const numbers = o.headers.map((_, i) => i).filter((i) => o.rows.some((r) => typeof r[i] === 'number'));
  return pdfFile(o.fileName, { ...o, landscape: o.headers.length > 6, tables: [{ headers: o.headers, rows: o.rows.map((r) => r.map(text)), numbers }] });
}
