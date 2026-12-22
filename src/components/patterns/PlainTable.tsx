import { cn } from '@/lib/utils';

/**
 * A short table without search or pages, such as the rows of one tab of a file. On a phone each row becomes a card
 * with its labels. `numbers` are the columns aligned to the right.
 */
export function PlainTable({ headers, rows, empty, numbers = [], caption }: {
  headers: string[]; rows: { key: string; cells: React.ReactNode[] }[]; empty: string; numbers?: number[]; caption?: string;
}) {
  if (!rows.length) return <p className="py-2 text-sm text-muted-foreground">{empty}</p>;
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="border-b border-border text-left text-[13px] text-muted-foreground">
              {headers.map((h, i) => <th key={i} scope="col" className={cn('px-3 py-2 font-semibold', numbers.includes(i) && 'text-right')}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-b border-border last:border-0">
                {r.cells.map((c, i) => <td key={i} className={cn('px-3 py-2 align-top', numbers.includes(i) && 'text-right tabular-nums')}>{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="flex flex-col gap-2 md:hidden">
        {rows.map((r) => (
          <li key={r.key} className="rounded-lg border border-border p-3 text-sm">
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
              {r.cells.map((c, i) => (c === null || c === '' ? null : (
                <div key={i} className="contents">
                  <dt className="text-muted-foreground">{headers[i]}</dt>
                  <dd className="break-words">{c}</dd>
                </div>
              )))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
