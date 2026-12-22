import writeXlsxFile from 'write-excel-file/node';

type Cell = string | number | boolean | Date | null | undefined;

export type Sheet = { name: string; headers: string[]; rows: Cell[][] };

/** One-sheet XLSX with a bold header row. Values keep their types (numbers stay numbers, dates stay dates). */
export const toXlsx = (headers: string[], rows: Cell[][], sheetName = 'Export') => toWorkbook([{ name: sheetName, headers, rows }]);

function page({ name, headers, rows }: Sheet) {
  const header = headers.map((h) => ({ value: h, fontWeight: 'bold' as const }));
  const body = rows.map((r) =>
    r.map((v) => (v === undefined ? null : Array.isArray(v) ? (v as unknown[]).join('; ') : v instanceof Date ? { value: v, type: Date, format: 'dd/mm/yyyy' } : v)),
  );
  // Excel refuses these characters and long names.
  return { sheet: name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31), data: [header, ...body] };
}

export async function toWorkbook(sheets: Sheet[]): Promise<Uint8Array> {
  const buffer = await writeXlsxFile(sheets.map(page)).toBuffer();
  return new Uint8Array(buffer);
}
