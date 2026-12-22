'use client';

import { Checkbox } from '@/components/ui/checkbox';

type Props<T> = {
  rows: T[];
  rowKey: (r: T) => string;
  title: (r: T) => React.ReactNode;
  subtitle?: (r: T) => React.ReactNode;
  /** A field with the key `actions` holds buttons, and is put at the bottom of the card. */
  fields: { key: string; label: string; cell: (r: T) => React.ReactNode }[];
  onOpen?: (r: T) => void;
  rowLabel?: (r: T) => string;
  selectable?: boolean;
  selected: Set<string>;
  onToggle: (id: string, on: boolean) => void;
};

/** Phone layout for a list: one card per row with a title, a subtitle, up to four fields and the buttons. */
export function MobileCards<T>({ rows, rowKey, title, subtitle, fields, onOpen, rowLabel, selectable, selected, onToggle }: Props<T>) {
  const actions = fields.find((f) => f.key === 'actions');
  const shown = fields.filter((f) => f !== actions).slice(0, 4);
  return (
    <ul className="flex flex-col gap-2 md:hidden">
      {rows.map((r) => {
        const id = rowKey(r);
        const body = (
          <>
            <span className="font-semibold">{title(r)}</span>
            {subtitle && <span className="text-sm text-muted-foreground">{subtitle(r)}</span>}
            {shown.length > 0 && (
              <span className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                {shown.map((f) => (
                  <span key={f.key} className="min-w-0">
                    <span className="block text-xs text-muted-foreground">{f.label}</span>
                    <span className="block break-words">{f.cell(r)}</span>
                  </span>
                ))}
              </span>
            )}
          </>
        );
        return (
          <li key={id} className="flex gap-3 rounded-lg bg-card p-4 shadow-sm">
            {selectable && (
              <Checkbox checked={selected.has(id)} onCheckedChange={(v) => onToggle(id, v === true)} aria-label={rowLabel?.(r)} className="mt-1" />
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              {onOpen ? (
                <button type="button" className="flex flex-col gap-1 text-left" onClick={() => onOpen(r)} aria-label={rowLabel?.(r)}>{body}</button>
              ) : (
                <div className="flex flex-col gap-1">{body}</div>
              )}
              {actions && <div>{actions.cell(r)}</div>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
